package Outpost::Runner;
#
# Runs player scripts in a sandbox directory with a timeout, and compares
# their behaviour (stdout, exit code, files written) with the reference
# solution on the same inputs.
#
use strict;
use warnings;
use Cwd qw(getcwd);
use File::Basename qw(dirname);
use File::Path qw(make_path remove_tree);
use JSON::PP ();
use POSIX qw(:sys_wait_h);
use Time::HiRes ();

# ---------------------------------------------------------------- files --

sub read_file {
    my ($path) = @_;
    open my $fh, '<:raw', $path or return undef;
    local $/;
    my $s = <$fh>;
    close $fh;
    return $s // '';
}

sub write_file {
    my ($path, $content) = @_;
    my $dir = dirname($path);
    make_path($dir) unless -d $dir;
    open my $fh, '>:raw', $path or die "Cannot write $path: $!\n";
    print {$fh} $content // '';
    close $fh;
}

# Fresh directory populated with a case's files ({ 'rel/path' => content }).
# A key ending in "/" creates an empty directory.
sub prepare_sandbox {
    my ($dir, $files) = @_;
    remove_tree($dir) if -e $dir;
    make_path($dir);
    for my $rel (sort keys %{ $files || {} }) {
        if ($rel =~ m{/$}) { make_path("$dir/$rel"); next }
        write_file("$dir/$rel", $files->{$rel});
    }
}

# { 'rel/path' => content } for every file under $dir
sub snapshot {
    my ($dir) = @_;
    my %tree;
    my @todo = ('');
    while (@todo) {
        my $rel = shift @todo;
        my $abs = $rel eq '' ? $dir : "$dir/$rel";
        opendir my $dh, $abs or next;
        for my $e (sort grep { $_ ne '.' && $_ ne '..' } readdir $dh) {
            my $r = $rel eq '' ? $e : "$rel/$e";
            if (-d "$dir/$r") { push @todo, $r }
            else              { $tree{$r} = read_file("$dir/$r") }
        }
        closedir $dh;
    }
    return \%tree;
}

# ------------------------------------------------------------- spawning --

# spawn(args => [...], cwd => DIR, stdin => STRING, env => {...},
#       timeout => SECONDS, tmp => DIR)   -- runs "perl @args"
sub spawn {
    my (%o) = @_;
    my $tmp = $o{tmp};
    make_path($tmp) unless -d $tmp;
    my ($in, $out, $err) = map { "$tmp/$_" } qw(stdin.txt stdout.txt stderr.txt);
    write_file($in, $o{stdin} // '');
    unlink $out, $err;

    my @cmd = ($^X, @{ $o{args} });
    local %ENV = (%ENV, %{ $o{env} || {} });
    my $old = getcwd();
    chdir $o{cwd} or die "Cannot chdir to $o{cwd}: $!\n";
    STDOUT->flush;
    STDERR->flush;

    my $pid;
    if ($^O eq 'MSWin32') {
        open my $save_in,  '<&', \*STDIN  or die "dup STDIN: $!";
        open my $save_out, '>&', \*STDOUT or die "dup STDOUT: $!";
        open my $save_err, '>&', \*STDERR or die "dup STDERR: $!";
        open STDIN,  '<', $in;
        open STDOUT, '>', $out;
        open STDERR, '>', $err;
        $pid = system(1, @cmd);
        open STDIN,  '<&', $save_in;
        open STDOUT, '>&', $save_out;
        open STDERR, '>&', $save_err;
    }
    else {
        $pid = fork();
        die "fork failed: $!\n" unless defined $pid;
        if ($pid == 0) {
            # Close the inherited STDIN first. If the game's own STDIN still
            # holds read-ahead data (piped or pasted input), reopening it in
            # place keeps that stale buffer, and exec's flush then seeks the
            # NEW file forward -- the script would see truncated input.
            close STDIN;
            open STDIN,  '<', $in  or POSIX::_exit(126);
            open STDOUT, '>', $out or POSIX::_exit(126);
            open STDERR, '>', $err or POSIX::_exit(126);
            { no warnings 'exec'; exec { $cmd[0] } @cmd; }
            POSIX::_exit(127);
        }
    }
    chdir $old;

    my $deadline = Time::HiRes::time() + ($o{timeout} || 5);
    my ($status, $timed_out) = (0, 0);
    while (1) {
        my $r = waitpid($pid, WNOHANG);
        if ($r == $pid || $r == -1) { $status = $?; last }
        if (Time::HiRes::time() > $deadline) {
            kill 'KILL', $pid;
            waitpid($pid, 0);
            ($status, $timed_out) = ($?, 1);
            last;
        }
        Time::HiRes::sleep(0.01);
    }
    return {
        stdout    => read_file($out) // '',
        stderr    => read_file($err) // '',
        exit      => ($status >> 8),
        timed_out => $timed_out,
    };
}

# Split a command line the way bash would: 'single quotes' are literal,
# "double quotes" only treat \ before $ ` " \ as an escape.
sub shell_split {
    my ($line) = @_;
    my (@words, $cur, $quote, $esc);
    for my $ch (split //, $line) {
        if ($esc) {
            # inside "..." a backslash only escapes $ ` " \ ; outside it escapes anything
            $cur .= '\\' if defined $quote && $ch !~ /[\$`"\\]/;
            $cur .= $ch;
            $esc = 0;
            next;
        }
        if (defined $quote && $quote eq "'") {
            if ($ch eq "'") { undef $quote } else { $cur .= $ch }
            next;
        }
        if ($ch eq '\\') { $esc = 1; $cur //= ''; next }
        if (defined $quote) {
            if ($ch eq '"') { undef $quote } else { $cur .= $ch }
            next;
        }
        if ($ch =~ /\s/)              { push @words, $cur if defined $cur; undef $cur; next }
        if ($ch eq "'" || $ch eq '"') { $quote = $ch; $cur //= ''; next }
        $cur .= $ch;
    }
    return undef if defined $quote || $esc;    # unbalanced quotes
    push @words, $cur if defined $cur;
    return \@words;
}

# oneliner.txt -> list of [words] (one command per non-comment line)
sub oneliner_commands {
    my ($file) = @_;
    my @cmds;
    my $n = 0;
    for my $line (split /\r?\n/, read_file($file) // '') {
        $n++;
        next if $line =~ /^\s*(#|$)/;
        my $words = shell_split($line)
            or return { error => "Line $n of oneliner.txt has an unclosed quote." };
        shift @$words if @$words && $words->[0] =~ /^perl(\.exe)?$/i;
        push @cmds, $words if @$words;
    }
    return \@cmds;
}

# Run a script (or the commands in oneliner.txt) against one test case.
sub execute {
    my ($p, $case, $script, $dir) = @_;
    prepare_sandbox($dir, $case->{files});
    my %common = (
        cwd     => $dir,
        stdin   => $case->{stdin},
        env     => $case->{env},
        timeout => $p->{timeout},
        tmp     => "$dir.io",
    );
    my $r;
    if ($p->{mode} eq 'oneliner') {
        my $cmds = oneliner_commands($script);
        $r = { stdout => '', stderr => '', exit => 0, timed_out => 0 };
        if (ref $cmds eq 'HASH') {
            @$r{qw(stderr exit)} = ("$cmds->{error}\n", 255);
        }
        elsif (!@$cmds) {
            @$r{qw(stderr exit)} = ("oneliner.txt has no commands yet (lines starting with # are comments).\n", 255);
        }
        for my $words (ref $cmds eq 'ARRAY' ? @$cmds : ()) {
            my $x = spawn(%common, args => $words);
            $r->{stdout} .= $x->{stdout};
            $r->{stderr} .= $x->{stderr};
            $r->{exit} ||= $x->{exit};
            $r->{timed_out} ||= $x->{timed_out};
            last if $x->{timed_out};
        }
    }
    else {
        $r = spawn(%common, args => [ $script, @{ $case->{args} || [] } ]);
    }
    $r->{tree} = snapshot($dir);
    return $r;
}

# ------------------------------------------------------------ comparing --

sub normalize {
    my ($s) = @_;
    $s //= '';
    $s =~ s/\r\n?/\n/g;
    my @lines = split /\n/, $s, -1;
    s/[ \t]+\z// for @lines;
    pop @lines while @lines && $lines[-1] eq '';
    return \@lines;
}

sub same_lines {
    my ($x, $y) = @_;
    return 0 unless @$x == @$y;
    for my $i (0 .. $#$x) { return 0 unless $x->[$i] eq $y->[$i] }
    return 1;
}

sub looks_numeric { defined $_[0] && !ref $_[0] && $_[0] =~ /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?\z/ }

# deep-compare decoded JSON, treating "3" and 3 as equal
sub same_data {
    my ($x, $y) = @_;
    my ($rx, $ry) = (ref $x, ref $y);
    if ($rx eq 'HASH' || $ry eq 'HASH') {
        return 0 unless $rx eq $ry;
        return 0 unless join("\0", sort keys %$x) eq join("\0", sort keys %$y);
        for (keys %$x) { return 0 unless same_data($x->{$_}, $y->{$_}) }
        return 1;
    }
    if ($rx eq 'ARRAY' || $ry eq 'ARRAY') {
        return 0 unless $rx eq $ry && @$x == @$y;
        for (0 .. $#$x) { return 0 unless same_data($x->[$_], $y->[$_]) }
        return 1;
    }
    return 1 if !defined $x && !defined $y;
    return 0 if !defined $x || !defined $y;
    return $x == $y if looks_numeric("$x") && looks_numeric("$y");
    return "$x" eq "$y";
}

sub compare {
    my ($p, $case, $exp, $got) = @_;
    return ({ type => 'timeout', seconds => $p->{timeout} }) if $got->{timed_out};

    my @problems;
    if ($case->{check_stdout} // 1) {
        my ($e, $g) = (normalize($exp->{stdout}), normalize($got->{stdout}));
        push @problems, { type => 'stdout', exp => $e, got => $g } unless same_lines($e, $g);
    }
    if (($case->{check_exit} // $p->{check_exit}) && $exp->{exit} != $got->{exit}) {
        push @problems, { type => 'exit', exp => $exp->{exit}, got => $got->{exit} };
    }

    my %json = map { $_ => 1 } @{ $case->{compare_json} || [] };
    my @files;
    if (($case->{compare} // '') eq '*') {
        my %all = (%{ $exp->{tree} }, %{ $got->{tree} });
        @files = sort keys %all;
    }
    elsif (ref $case->{compare}) {
        @files = @{ $case->{compare} };
    }
    push @files, grep { my $f = $_; !grep { $_ eq $f } @files } sort keys %json;

    for my $f (@files) {
        my ($ef, $gf) = ($exp->{tree}{$f}, $got->{tree}{$f});
        next if !defined $ef && !defined $gf;
        if (!defined $gf) { push @problems, { type => 'file', path => $f, kind => 'missing' }; next }
        if (!defined $ef) { push @problems, { type => 'file', path => $f, kind => 'extra' };   next }
        if ($json{$f}) {
            my $ed = eval { JSON::PP->new->allow_nonref->decode($ef) };
            my $gd = eval { JSON::PP->new->allow_nonref->decode($gf) };
            if (!defined $gd && $gf =~ /\S/) {
                push @problems, { type => 'file', path => $f, kind => 'badjson', error => $@ };
            }
            elsif (!same_data($ed, $gd)) {
                my $pp = JSON::PP->new->canonical->pretty;
                push @problems, { type => 'file', path => $f, kind => 'differs',
                    exp => normalize($pp->encode($ed)), got => normalize(defined $gd ? $pp->encode($gd) : '') };
            }
            next;
        }
        my ($e, $g) = (normalize($ef), normalize($gf));
        push @problems, { type => 'file', path => $f, kind => 'differs', exp => $e, got => $g }
            unless same_lines($e, $g);
    }
    return @problems;
}

# ---------------------------------------------------------------- check --

# check(puzzle => $p, player => FILE, reference => FILE, work => DIR,
#       cases => [...]) -> result hashref
sub check {
    my (%o) = @_;
    my ($p, $player, $ref, $work) = @o{qw(puzzle player reference work)};
    return { ok => 0, stage => 'missing' } unless -e $player;

    if ($p->{mode} ne 'oneliner') {
        my $syn = spawn(args => [ '-c', $player ], cwd => dirname($player), stdin => '',
                        tmp => "$work/syntax.io", timeout => 15);
        if ($syn->{exit} != 0 || $syn->{timed_out}) {
            return { ok => 0, stage => 'syntax', stderr => $syn->{stderr} };
        }
    }

    my $src = read_file($player) // '';
    $src =~ s/^\s*#.*$//mg;
    for my $req (@{ $p->{requires} }) {
        return { ok => 0, stage => 'require', message => $req->[1] } unless $src =~ $req->[0];
    }

    my @cases = @{ $o{cases} };
    my $warnings = '';
    for my $i (0 .. $#cases) {
        my $case = $cases[$i];
        my $exp  = execute($p, $case, $ref, "$work/expected");
        die "Internal error: the reference solution for $p->{id} timed out (case $i).\n"
            if $exp->{timed_out};
        if ($ENV{OUTPOST_DEV} && $exp->{stderr} =~ /\S/) {
            print STDERR "[dev] reference stderr on case $i:\n$exp->{stderr}";
        }
        my $got = execute($p, $case, $player, "$work/actual");
        $warnings ||= $got->{stderr} if $got->{stderr} =~ /\S/ && !$got->{exit};
        my @problems = compare($p, $case, $exp, $got);
        if (@problems) {
            return { ok => 0, stage => 'test', index => $i, total => scalar @cases,
                     case => $case, problems => \@problems, got => $got, exp => $exp };
        }
    }
    return { ok => 1, total => scalar @cases, warnings => $warnings };
}

# ----------------------------------------------------- error explanation --

my @EXPLAIN = (
    [ qr/Global symbol "([\$\@%]\w+)" requires explicit package name/,
      sub { "`$_[0]` was used without being declared. Under `use strict`, declare a variable with `my` the first time you use it: `my $_[0] = ...;`" } ],
    [ qr/syntax error at .*? line (\d+)/,
      sub { "Perl got confused around line $_[0]. The usual suspects: a missing `;` at the end of the line BEFORE it, or an unclosed `(`, `{` or quote." } ],
    [ qr/Can't find string terminator "(.)"/,
      sub { "A string that started with $_[0] never ends. Check your quotes come in pairs." } ],
    [ qr/Missing right curly or square bracket/,
      sub { "A `{` or `[` is never closed. Count your brackets." } ],
    [ qr/Unmatched right (?:curly|square) bracket/,
      sub { "There's a closing `}` or `]` with no matching opener." } ],
    [ qr/Bareword "(\w+)" not allowed while "strict subs"/,
      sub { "Perl doesn't know what `$_[0]` is. Strings need quotes, variables need a sigil (`\$`, `\@`, `%`)." } ],
    [ qr/Use of uninitialized value( \S+)?/,
      sub { my $v = $_[0] // ''; $v =~ s/^ //; "Something" . ($v ? " (`$v`)" : '') . " was undef (empty) when you used it. Did the read fail, is a hash key missing, or did you read past the end of the input?" } ],
    [ qr/Argument "(.*?)" isn't numeric/,
      sub { "You used the text \"$_[0]\" as a number. Forgot to `chomp`? Or used `==` where `eq` was needed (strings compare with `eq`)?" } ],
    [ qr/Can't locate (\S+) in \@INC/,
      sub { "Perl can't find the module file `$_[0]`. Check the spelling of the `use` line." } ],
    [ qr/Scalar value \@(\w+)\[/,
      sub { "To get ONE element of `\@$_[0]`, write `\$$_[0]\[...]` - the sigil shows what you get back (one thing = `\$`)." } ],
    [ qr/Not an? (ARRAY|HASH|CODE) reference/,
      sub { "You dereferenced something that isn't a $_[0] reference. `print ref(\$thing)` shows what it really is." } ],
    [ qr/Can't use string \("(.*?)"\) as an? (\w+) ref/,
      sub { "You treated the plain value \"$_[0]\" as a $_[1] reference. Did you mean to store `\\\@array` / `[...]` / `{...}`?" } ],
    [ qr/Odd number of elements in hash assignment/,
      sub { "A hash was assigned a list with an odd number of items - keys and values must come in pairs." } ],
    [ qr/readline\(\) on (?:closed|unopened) filehandle/,
      sub { "You read from a filehandle that never opened. Always write `open(...) or die \"...: \$!\";` so you see why." } ],
    [ qr/Useless use of .*? in void context/,
      sub { "A value is computed and then thrown away. Missing `print`, or a stray comma?" } ],
    [ qr/Can't call method "(\w+)"/,
      sub { "Method `$_[0]` was called on something that isn't an object (often undef)." } ],
    [ qr/Illegal division by zero/,
      sub { "Division by zero! Check for empty input before computing averages and percentages." } ],
    [ qr/Possible unintended interpolation of (\S+)/,
      sub { "`$_[0]` inside double quotes is treated as a variable. Escape it as `\\$_[0]` or use single quotes." } ],
);

# Friendly DROM-style explanations for the errors in a stderr dump.
sub explain {
    my ($stderr) = @_;
    my (@tips, %seen);
    for my $rule (@EXPLAIN) {
        my ($re, $fn) = @$rule;
        next unless $stderr =~ $re;
        my $tip = $fn->($1, $2);
        push @tips, $tip unless $seen{$tip}++;
        last if @tips >= 3;
    }
    return @tips;
}

1;
