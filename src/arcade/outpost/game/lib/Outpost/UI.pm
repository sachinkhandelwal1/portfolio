package Outpost::UI;
#
# Terminal output helpers: colours, boxes, and the tiny markup used in
# puzzle files:
#
#     # Heading            (a line starting with "# ")
#         indented code    (a line starting with 4 spaces)
#     DROM: speech         (the droid talking)
#     `inline code`        (backticks)
#
use strict;
use warnings;
use Exporter 'import';
use Term::ANSIColor ();

our @EXPORT_OK = qw(c render plain hr box pause_enter ask set_color color_on);

my $COLOR = 1;

my %STYLE = (
    title  => 'bold bright_yellow',
    head   => 'bold bright_cyan',
    code   => 'bright_cyan',
    drom   => 'bold yellow',
    ok     => 'bold bright_green',
    bad    => 'bold bright_red',
    warn   => 'bright_yellow',
    dim    => 'bright_black',
    prompt => 'bold green',
    room   => 'bold bright_magenta',
    em     => 'bold',
);

sub set_color { $COLOR = $_[0] ? 1 : 0 }
sub color_on  { $COLOR }

# c('ok', "text") -> coloured text (or plain text when colour is off)
sub c {
    my ($style, $text) = @_;
    return $text unless $COLOR && $STYLE{$style};
    return join "\n", map { $_ eq '' ? '' : Term::ANSIColor::colored($_, $STYLE{$style}) }
        split /\n/, $text, -1;
}

sub inline {
    my ($s) = @_;
    $s =~ s/`([^`]+)`/c('code', $1)/ge;
    return $s;
}

# Split markup into [kind, line] pairs: kind is code, head, drom or text.
# A line indented 4+ spaces is code, EXCEPT the wrapped continuation of a
# bullet ("  - ..." or "  1. ...") -- that is ordinary text.
sub classify {
    my ($text) = @_;
    my (@out, $list_col);
    for my $line (split /\n/, $text // '', -1) {
        $list_col = undef if $line !~ /^ /;    # blank or unindented line ends a list
        my ($indent) = $line =~ /^( *)/;
        my $ind = length $indent;
        if ($line =~ /^( *(?:-|\d+\.) +)\S/ && ($ind <= 3 || (defined $list_col && $ind >= $list_col))) {
            $list_col = length $1;                          # a bullet (maybe nested)
            push @out, [ text => $line ];
        }
        elsif (defined $list_col && $line =~ /\S/
               && ($ind == $list_col || ($ind > $list_col && $line =~ /`[^`]+`/))) {
            push @out, [ text => $line ];                   # bullet continuation
        }
        elsif ($line =~ /^    /)      { push @out, [ code => $line ] }
        elsif ($line =~ /^# (.*)$/)   { push @out, [ head => $1 ] }
        elsif ($line =~ /^DROM:/)     { push @out, [ drom => $line ] }
        else                          { push @out, [ text => $line ] }
    }
    return @out;
}

# Turn puzzle markup into coloured terminal text.
sub render {
    my @out;
    for (classify($_[0])) {
        my ($kind, $line) = @$_;
        if    ($kind eq 'code') { push @out, c('code', $line) }
        elsif ($kind eq 'head') { push @out, c('head', $line) }
        elsif ($kind eq 'drom') { $line =~ s/^(DROM:)//; push @out, c('drom', $1) . inline($line) }
        else                    { push @out, inline($line) }
    }
    return join("\n", @out) . "\n";
}

# Strip markup for plain-text files (TASK.txt, LESSON.txt, CODEX.txt).
# Code lines keep their backticks: in Perl code they are real syntax.
sub plain {
    my @out;
    for (classify($_[0])) {
        my ($kind, $line) = @$_;
        if    ($kind eq 'code') { push @out, $line }
        elsif ($kind eq 'head') { push @out, $line, '-' x length $line }
        else                    { push @out, $line =~ s/`([^`]+)`/$1/gr }
    }
    return join "\n", @out;
}

sub hr { c('dim', ('-' x 74) . "\n") }

sub box {
    my ($left, $right) = @_;
    $right //= '';
    my $w      = 72;
    my $inner  = $w - 4;
    my $gap    = $inner - length($left) - length($right);
    $gap = 1 if $gap < 1;
    my $line = '+' . ('-' x ($w - 2)) . '+';
    return c('room', $line) . "\n"
         . c('room', '| ') . c('title', $left) . (' ' x $gap) . c('room', $right) . c('room', ' |') . "\n"
         . c('room', $line) . "\n";
}

# Wait for Enter. Returns what the user typed (trimmed), or undef at EOF.
sub pause_enter {
    my ($msg) = @_;
    print c('dim', $msg // '[ press Enter to continue ]'), ' ';
    my $in = <STDIN>;
    return undef unless defined $in;
    $in =~ s/^\s+|\s+$//g;
    return $in;
}

sub ask {
    my ($question, $default) = @_;
    print $question, ' ';
    my $in = <STDIN>;
    return $default unless defined $in;
    $in =~ s/^\s+|\s+$//g;
    return length $in ? $in : $default;
}

1;
