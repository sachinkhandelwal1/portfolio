package POSIX;
#
# Minimal pure-Perl stand-in for POSIX, which the WebAssembly build of Perl
# used in the browser doesn't include. Covers what the game and typical
# beginner scripts use.
#
use strict;
use warnings;
use Exporter 'import';

our @EXPORT_OK = qw(floor ceil fmod pow strftime INT_MAX INT_MIN DBL_MAX
                    WNOHANG WUNTRACED WIFEXITED WEXITSTATUS WIFSIGNALED WTERMSIG
                    _exit isatty EXIT_SUCCESS EXIT_FAILURE);
our %EXPORT_TAGS = (
    sys_wait_h => [qw(WNOHANG WUNTRACED WIFEXITED WEXITSTATUS WIFSIGNALED WTERMSIG)],
    math_h     => [qw(floor ceil fmod pow)],
    limits_h   => [qw(INT_MAX INT_MIN)],
    stdlib_h   => [qw(EXIT_SUCCESS EXIT_FAILURE)],
);
our @EXPORT = qw(floor ceil fmod strftime);

sub WNOHANG ()      { 1 }
sub WUNTRACED ()    { 2 }
sub WIFEXITED       { ($_[0] & 0x7f) == 0 }
sub WEXITSTATUS     { ($_[0] >> 8) & 0xff }
sub WIFSIGNALED     { ($_[0] & 0x7f) != 0 }
sub WTERMSIG        { $_[0] & 0x7f }
sub INT_MAX ()      { 2147483647 }
sub INT_MIN ()      { -2147483648 }
sub DBL_MAX ()      { 1.79769313486232e+308 }
sub EXIT_SUCCESS () { 0 }
sub EXIT_FAILURE () { 1 }

sub floor { my $x = shift; my $i = int $x; $i -= 1 if $x < 0 && $x != $i; $i }
sub ceil  { my $x = shift; my $i = int $x; $i += 1 if $x > 0 && $x != $i; $i }
sub fmod  { my ($x, $y) = @_; $x - $y * int($x / $y) }
sub pow   { $_[0] ** $_[1] }
sub isatty { 0 }
sub _exit { CORE::exit($_[0] // 0) }

my @DAY  = qw(Sunday Monday Tuesday Wednesday Thursday Friday Saturday);
my @MON  = qw(January February March April May June July August September October November December);

sub strftime {
    my ($fmt, @t) = @_;
    my ($sec, $min, $hour, $mday, $mon, $year, $wday, $yday) = @t;
    $wday //= 0;
    $yday //= 0;
    my %f = (
        Y => sprintf('%04d', $year + 1900), y => sprintf('%02d', ($year + 1900) % 100),
        m => sprintf('%02d', $mon + 1),    d => sprintf('%02d', $mday),
        e => sprintf('%2d', $mday),        H => sprintf('%02d', $hour),
        I => sprintf('%02d', ($hour % 12) || 12), M => sprintf('%02d', $min),
        S => sprintf('%02d', $sec),        p => $hour < 12 ? 'AM' : 'PM',
        A => $DAY[$wday], a => substr($DAY[$wday], 0, 3),
        B => $MON[$mon],  b => substr($MON[$mon], 0, 3), h => substr($MON[$mon], 0, 3),
        j => sprintf('%03d', $yday + 1),   n => "\n", t => "\t", '%' => '%',
        Z => 'UTC', z => '+0000', s => 0,
    );
    $f{F} = "$f{Y}-$f{m}-$f{d}";
    $f{T} = "$f{H}:$f{M}:$f{S}";
    $f{D} = "$f{m}/$f{d}/$f{y}";
    $f{R} = "$f{H}:$f{M}";
    $f{c} = "$f{a} $f{b} $f{e} $f{T} $f{Y}";
    $fmt =~ s/%([a-zA-Z%])/exists $f{$1} ? $f{$1} : "%$1"/ge;
    return $fmt;
}

1;
