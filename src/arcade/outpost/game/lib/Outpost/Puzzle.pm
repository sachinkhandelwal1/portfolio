package Outpost::Puzzle;
#
# Loads puzzle files from puzzles/*.pz. A puzzle file is plain text split
# into sections by lines like "=== story". See any .pz file for the format.
#
use strict;
use warnings;
use Outpost::Gen;

sub load_all {
    my ($dir) = @_;
    opendir my $dh, $dir or die "Cannot open puzzle directory $dir: $!\n";
    my @files = sort grep { /^\d\d-[\w-]+\.pz$/ } readdir $dh;
    closedir $dh;
    my @puzzles = map { load("$dir/$_") } @files;
    $puzzles[$_]{num} = $_ + 1 for 0 .. $#puzzles;
    return @puzzles;
}

sub load {
    my ($path) = @_;
    open my $fh, '<', $path or die "Cannot open $path: $!\n";
    my (%p, @hints, $section);
    while (my $line = <$fh>) {
        $line =~ s/\r//g;
        if ($line =~ /^=== (\w+)\s*$/) {
            $section = $1;
            push @hints, '' if $section eq 'hint';
            next;
        }
        next unless defined $section;
        if ($section eq 'hint') { $hints[-1] .= $line }
        else                    { $p{$section} .= $line }
    }
    close $fh;

    for my $line (split /\n/, delete $p{meta} // '') {
        $p{$1} = $2 if $line =~ /^(\w+):\s*(.*?)\s*$/;
    }
    ($p{id}) = $path =~ /(\d\d-[\w-]+)\.pz$/;
    $p{mode}    //= 'script';
    $p{timeout} //= 5;
    $p{hints} = [ map { trim($_) } @hints ];
    $p{$_} = trim($p{$_}) for qw(story lesson task codex success);
    for my $k (qw(starter solution)) {
        $p{$k} = trim($p{$k}) . "\n";
    }
    $p{requires} = [];
    for my $line (split /\n/, delete $p{require} // '') {
        next unless $line =~ /\S/;
        my ($re, $msg) = split /\s+::\s+/, $line, 2;
        push @{ $p{requires} }, [ qr/$re/m, $msg ];
    }
    return \%p;
}

# Generate this puzzle's test cases. Case 0 is always the fixed example
# that also gets copied into the player's workspace.
sub cases {
    my ($p, $seed) = @_;
    my $code = $p->{cases};
    return ({ name => 'example' }) unless defined $code && $code =~ /\S/;
    $p->{_cases_sub} ||= do {
        my $sub = eval "package Outpost::Cases; use strict; use warnings;\n#line 1 \"$p->{id} cases\"\n$code";
        die "Puzzle $p->{id}: broken cases section: $@" unless ref $sub eq 'CODE';
        $sub;
    };
    my $gen = Outpost::Gen->new($seed);
    return $p->{_cases_sub}->($gen);
}

sub trim {
    my ($s) = @_;
    $s //= '';
    $s =~ s/\A\s*\n//;
    $s =~ s/\s+\z//;
    return $s;
}

1;
