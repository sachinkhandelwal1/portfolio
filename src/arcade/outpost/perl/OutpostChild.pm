package OutpostChild;
#
# Runs one "perl ARGS" command inside a fresh browser Perl interpreter:
# a script file, `-c FILE` (syntax check) or a one-liner (-n -p -l -a -F -i
# -e -E -M -w). Called by the JavaScript host with the request as JSON.
#
use strict;
use warnings;
use JSON::PP ();
use OutpostProc ();

our $DEADLINE = 0;

sub finish_die {
    my ($err, $errno, $status) = @_;
    print STDERR $err;
    STDOUT->flush;
    # Same rule as perl: $! if set, else $? >> 8, else 255.
    CORE::exit($errno ? ($errno & 0xff) : ($status >> 8) ? ($status >> 8) : 255);
}

# Statement-level watchdog: with $^P line debugging on, DB::DB runs before
# every statement of code compiled afterwards.
sub arm_timeout {
    my ($seconds) = @_;
    $DEADLINE = time + $seconds;
    no strict 'refs';
    *{'DB::DB'} = sub {
        if (time > $DEADLINE) {
            print STDERR "\n[timed out after ${seconds}s]\n";
            CORE::exit(124);
        }
    };
    $DB::trace = 1;
    $^P = 0x02;
}

sub syntax_check {
    my ($file) = @_;
    open my $fh, '<', $file or do { print STDERR "Can't open perl script \"$file\": $!\n"; CORE::exit(2) };
    my $src = do { local $/; <$fh> };
    close $fh;
    $src =~ s/^__(?:END|DATA)__\b.*\z//ms;
    my $ok = eval "package main; no strict; no warnings; sub {\n#line 1 \"$file\"\n$src\n;}";
    if (!$ok) {
        print STDERR $@, "$file had compilation errors.\n";
        CORE::exit(255);
    }
    print STDERR "$file syntax OK\n";
    CORE::exit(0);
}

# Turn perl command-line switches into the equivalent program text.
sub oneliner {
    my (@args) = @_;
    my (@code, %sw, @mods);
    while (@args && $args[0] =~ /^-(.+)/s) {
        my $cluster = $1;
        shift @args;
        last if $cluster eq '-';
        while (length $cluster) {
            my $c = substr($cluster, 0, 1, '');
            if ($c eq 'e' || $c eq 'E') {
                $sw{E} = 1 if $c eq 'E';
                push @code, length $cluster ? $cluster : shift(@args) // '';
                $cluster = '';
            }
            elsif ($c eq 'n' || $c eq 'p' || $c eq 'a' || $c eq 'w') { $sw{$c} = 1 }
            elsif ($c eq 'l') {
                $sw{l} = 1;
                if ($cluster =~ s/^([0-7]+)//) { $sw{l_oct} = oct $1 }
            }
            elsif ($c eq 'i') { $sw{i} = $cluster; $cluster = '' }
            elsif ($c eq 'F') { $sw{F} = $cluster; $sw{a} = 1; $cluster = '' }
            elsif ($c eq 'M' || $c eq 'm') {
                my $m = length $cluster ? $cluster : shift(@args) // '';
                $cluster = '';
                if ($m =~ /^(-?)([\w:]+)=(.*)$/) { push @mods, "use $2 split(/,/, q\0$3\0);" }
                else                            { push @mods, ($m =~ s/^-// ? "no $m;" : "use $m;") }
            }
            elsif ($c eq 'C' || $c eq 's' || $c eq 'T' || $c eq 't' || $c eq 'W' || $c eq 'X') { $cluster = '' }
            else { print STDERR "Unrecognized switch: -$c$cluster  (-h will show valid options).\n"; CORE::exit(29) }
        }
    }
    $sw{n} = 1 if $sw{a} && !$sw{p};
    if (!@code) {
        my $file = shift @args;
        return ('script', $file, @args) if defined $file;
        print STDERR "No program given.\n";
        CORE::exit(2);
    }
    my $body = join "\n", @code;
    my $pre  = join '', @mods;
    $pre .= 'use feature qw(say state fc current_sub);' if $sw{E};
    $pre .= 'BEGIN { $^W = 1 }' if $sw{w};
    $pre .= 'BEGIN { $\\ = ' . (defined $sw{l_oct} ? 'chr(' . $sw{l_oct} . ')' : '$/') . ' }' if $sw{l};
    if ($sw{n} || $sw{p}) {
        my $split = '';
        if ($sw{a}) {
            my $pat = defined $sw{F} && length $sw{F} ? $sw{F} : q{' '};
            $pat = "/$pat/" if defined $sw{F} && length $sw{F} && $pat !~ m{^([/'"]).*\1$}s;
            $split = "our \@F = split($pat, \$_, 0);";
        }
        my $chomp = $sw{l} ? 'chomp;' : '';
        $body = "LINE: while (defined(\$_ = readline ARGV)) { $chomp$split\n#line 1 \"-e\"\n$body\n;}"
              . ($sw{p} ? ' continue { die "-p destination: $!\n" unless print $_; }' : '');
    }
    else {
        $body = "\n#line 1 \"-e\"\n$body\n;";
    }
    return ('code', "package main; no strict; no warnings; $pre$body", (defined $sw{i} ? $sw{i} : undef), @args);
}

sub run_request {
    my ($json) = @_;
    my $req = JSON::PP->new->decode($json);
    my @args = @{ $req->{args} || [] };
    %ENV = (%ENV, %{ $req->{env} || {} });
    chdir $req->{cwd} or do { print STDERR "Cannot chdir to $req->{cwd}: $!\n"; CORE::exit(126) };
    $| = 1;
    STDERR->autoflush(1);
    OutpostProc::install();
    $OutpostProc::TIMEOUT = $req->{timeout} || 10;

    if (@args && $args[0] eq '-c') { syntax_check($args[1]) }

    my ($kind, @rest) = @args && $args[0] =~ /^-/ ? oneliner(@args) : ('script', @args);
    arm_timeout($req->{timeout} || 5);
    if ($kind eq 'script') {
        my ($script, @argv) = @rest;
        if (!defined $script || !-e $script) {
            print STDERR "Can't open perl script \"" . ($script // '') . "\": No such file or directory\n";
            CORE::exit(2);
        }
        $0 = $script;
        @ARGV = @argv;
        my $abs = $script =~ m{^/} ? $script : "./$script";
        local $@;
        $! = 0;
        package main;
        do $abs;
        OutpostChild::finish_die($@, $! + 0, $? + 0) if $@;
        CORE::exit(0);
    }
    my ($code, $inplace, @argv) = @rest;
    $0 = '-e';
    @ARGV = @argv;
    $^I = $inplace if defined $inplace;
    local $@;
    package main;
    eval $code;
    OutpostChild::finish_die($@, $! + 0, $? + 0) if $@;
    CORE::exit(0);
}

1;
