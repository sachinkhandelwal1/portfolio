package OutpostProc;
#
# Process emulation for Perl running in the browser.
#
# There is no fork/exec in WebAssembly, so "running a program" means asking
# the JavaScript host to start a fresh Perl interpreter on the same in-memory
# filesystem (main::js_spawn). This module turns system(), backticks and
# open(FH, '-|', ...) into such calls when the command is perl, which is all
# the game's puzzles ever run.
#
use strict;
use warnings;
use Cwd ();
use JSON::PP ();
use Scalar::Util ();
use Symbol ();

my $JSON = JSON::PP->new->ascii->canonical;
our $TIMEOUT = 10;
my %PIPE_STATUS;    # refaddr of a pipe handle -> exit status for close()

# Split a command line roughly like /bin/sh would.
sub shell_words {
    my ($line) = @_;
    my (@w, $cur, $q);
    for my $ch (split //, $line) {
        if (defined $q) {
            if ($ch eq $q) { undef $q } else { $cur .= $ch }
            next;
        }
        if ($ch eq '"' || $ch eq "'") { $q = $ch; $cur //= ''; next }
        if ($ch =~ /\s/) { push @w, $cur if defined $cur; undef $cur; next }
        $cur .= $ch;
    }
    push @w, $cur if defined $cur;
    return @w;
}

sub is_perl { defined $_[0] && ($_[0] eq $^X || $_[0] =~ m{(?:^|/)perl(?:5[\d.]*)?(?:\.exe)?$}i) }

# Run a command; returns { stdout, stderr, exit, timed_out }.
sub run {
    my ($cmd, %o) = @_;
    my @cmd = @$cmd;
    if (!is_perl($cmd[0])) {
        my $name = $cmd[0] // '';
        return { stdout => '', stderr => "sh: $name: command not found (only perl can run in the browser)\n",
                 exit => 127, timed_out => 0 };
    }
    shift @cmd;
    my $req = {
        args    => \@cmd,
        cwd     => $o{cwd} // Cwd::getcwd(),
        stdin   => $o{stdin} // '',
        env     => { %ENV, %{ $o{env} || {} } },
        timeout => $o{timeout} || $TIMEOUT,
    };
    return $JSON->decode(main::js_spawn($JSON->encode($req)));
}

# Parse a shell command string: words plus the redirections we understand.
sub parse_shell {
    my ($line) = @_;
    my %r = (merge => 0, quiet => 0, stdin => undef);
    $r{merge} = 1 if $line =~ s/\s*2>&1\s*/ /g;
    $r{quiet} = 1 if $line =~ s{\s*2>\s*/dev/null\s*}{ }g;
    if ($line =~ s/\s*<\s*(\S+)\s*/ /) {
        my $f = $1;
        if (open my $fh, '<', $f) { local $/; $r{stdin} = <$fh>; close $fh }
    }
    return ([ shell_words($line) ], \%r);
}

sub status_of { my $r = shift; $r->{timed_out} ? 9 : (($r->{exit} & 0xff) << 8) }

sub _system (@) {
    my @cmd = @_;
    my $redir = {};
    if (@cmd == 1) {
        my ($words, $r) = parse_shell($cmd[0]);
        @cmd   = @$words;
        $redir = $r;
    }
    my $r = run(\@cmd, stdin => $redir->{stdin});
    print STDOUT $r->{stdout};
    print STDERR $r->{stderr} unless $redir->{quiet};
    STDOUT->flush;
    $? = status_of($r);
    return $?;
}

sub _readpipe (;$) {
    my ($line) = @_;
    $line = $_ unless defined $line;
    my ($words, $redir) = parse_shell($line);
    my $r = run($words, stdin => $redir->{stdin});
    my $out = $r->{stdout};
    if ($redir->{merge}) { $out .= $r->{stderr} }
    elsif (!$redir->{quiet}) { print STDERR $r->{stderr} }
    $? = status_of($r);
    return wantarray ? split(/^/m, $out) : $out;
}

sub _handle {
    my ($h, $pkg) = @_;
    return $h if ref $h || !defined $h;
    return Symbol::qualify_to_ref($h, $pkg);
}

sub _open (*;$@) {
    my $pkg = caller;
    my $fh  = \$_[0];
    my $mode = $_[1];
    my @cmd;
    if (@_ >= 3 && defined $mode && $mode =~ /^\s*-\|\s*$/) {
        @cmd = @_ > 3 ? @_[2 .. $#_] : shell_words($_[2]);
    }
    elsif (@_ == 2 && defined $mode && $mode =~ /^\s*(.+?)\s*\|\s*$/) {
        @cmd = shell_words($1);
    }
    elsif ((@_ >= 3 && defined $mode && $mode =~ /^\s*\|-\s*$/) || (@_ == 2 && defined $mode && $mode =~ /^\s*\|/)) {
        $! = 38;    # ENOSYS
        return undef;
    }
    if (@cmd) {
        my $r = run(\@cmd);
        print STDERR $r->{stderr};
        my $out = $r->{stdout};
        my $h = ref $$fh || !defined $$fh ? undef : _handle($$fh, $pkg);
        my $ok = $h ? CORE::open($h, '<', \$out) : CORE::open($_[0], '<', \$out);
        $PIPE_STATUS{ Scalar::Util::refaddr($h // $_[0]) } = status_of($r) if $ok;
        return $ok;
    }
    my $h = (!ref $_[0] && defined $_[0] && $_[0] ne '') ? _handle($_[0], $pkg) : undef;
    if (@_ == 1) { return $h ? CORE::open($h) : CORE::open($_[0]) }
    if (@_ == 2) { return $h ? CORE::open($h, $_[1]) : CORE::open($_[0], $_[1]) }
    if (@_ == 3) { return $h ? CORE::open($h, $_[1], $_[2]) : CORE::open($_[0], $_[1], $_[2]) }
    return $h ? CORE::open($h, $_[1], @_[2 .. $#_]) : CORE::open($_[0], $_[1], @_[2 .. $#_]);
}

sub _close (;*) {
    my $pkg = caller;
    return CORE::close() unless @_;
    my $h = _handle($_[0], $pkg);
    my $addr = Scalar::Util::refaddr($h);
    if (defined $addr && exists $PIPE_STATUS{$addr}) {
        CORE::close($h);
        $? = delete $PIPE_STATUS{$addr};
        $! = 0;
        return $? == 0;
    }
    return CORE::close($h);
}

# Install the overrides. They only affect code compiled afterwards.
sub install {
    no warnings 'once';
    $^X = '/usr/bin/perl';
    *CORE::GLOBAL::system   = \&_system;
    *CORE::GLOBAL::readpipe = \&_readpipe;
    *CORE::GLOBAL::open     = \&_open;
    *CORE::GLOBAL::close    = \&_close;
    *CORE::GLOBAL::chmod    = sub { my $mode = shift; scalar @_ };
    *CORE::GLOBAL::chown    = sub { splice @_, 0, 2; scalar @_ };
}

1;
