package Outpost::Gen;
#
# Random test-data helpers used by the "cases" section of each puzzle.
# Every check uses a fresh seed, so hard-coding the expected answer
# won't get you through a door. Nice try though.
#
use strict;
use warnings;

my @FIRST = qw(Ada Bilal Chen Dara Emeka Freya Goro Hana Ines Jonas Kofi Lena
               Mateo Nadia Oskar Priya Quinn Rafael Sana Tomas Uma Viktor Wren
               Ximena Yusuf Zoe Ilse Marek Noor Teo);
my @LAST  = qw(Kane Okafor Ruiz Lindqvist Tanaka Haddad Novak Mensah Petrov Silva
               Brennan Achebe Kowalski Moreau Sato Varga Osei Dubois Iqbal Reyes);
my @WORDS = qw(amber basalt cinder delta ember falcon granite harbor iris juniper
               kestrel lumen meridian nimbus onyx pylon quartz rover sierra tundra
               umber vector willow xenon yonder zephyr);

sub new {
    my ($class, $seed) = @_;
    srand(defined $seed ? $seed : time ^ $$);
    return bless {}, $class;
}

sub num    { my ($s, $lo, $hi) = @_; return $lo + int rand($hi - $lo + 1) }
sub pick   { my $s = shift; return $_[ int rand @_ ] }
sub chance { my ($s, $p) = @_; return rand() < $p }
sub float  { my ($s, $lo, $hi, $dp) = @_; return sprintf("%.${dp}f", $lo + rand($hi - $lo)) }

sub shuffle {
    my $s = shift;
    my @a = @_;
    for (my $i = @a; --$i > 0;) {
        my $j = int rand($i + 1);
        @a[$i, $j] = @a[$j, $i];
    }
    return @a;
}

# sample(3, @list) -> 3 distinct elements
sub sample {
    my ($s, $n, @list) = @_;
    my @sh = $s->shuffle(@list);
    $n = @sh if $n > @sh;
    return @sh[0 .. $n - 1];
}

sub first_name { $_[0]->pick(@FIRST) }
sub last_name  { $_[0]->pick(@LAST) }
sub name       { my $s = shift; return $s->first_name . ' ' . $s->last_name }
sub word       { $_[0]->pick(@WORDS) }
sub words      { my ($s, $n) = @_; return $s->sample($n, @WORDS) }
sub ip         { my $s = shift; return join '.', map { $s->num(1, 254) } 1 .. 4 }
sub hexstr     { my ($s, $n) = @_; return join '', map { sprintf '%x', int rand 16 } 1 .. $n }

1;
