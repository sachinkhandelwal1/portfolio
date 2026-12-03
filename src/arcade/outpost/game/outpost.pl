#!/usr/bin/perl
#
#   OUTPOST OASIS-7  --  a Perl adventure in text, systems and automation
#
#   perl outpost.pl             start or continue the game
#   perl outpost.pl check       test your current script and exit
#   perl outpost.pl run         run your current script on the example data
#   perl outpost.pl status      show your progress
#
#   This game is itself written in Perl. When you reach the Launch Bay,
#   come back and read it -- you'll understand every line.
#
use strict;
use warnings;
use FindBin qw($Bin);
use lib "$Bin/lib";

use File::Path qw(make_path remove_tree);
use File::Spec;
use JSON::PP ();
use List::Util qw(sum0 max min);

use Outpost::UI qw(c render plain hr box pause_enter ask set_color);
use Outpost::Puzzle;
use Outpost::Runner;

$| = 1;

my $ROOT      = $Bin;
my $HOME      = $ENV{OUTPOST_HOME} || $ROOT;    # where saves and workspace live
my $STATE_DIR = "$HOME/.outpost";
my $SAVE_FILE = "$STATE_DIR/save.json";
my $WORKSPACE = "$HOME/workspace";

my @PUZZLES = Outpost::Puzzle::load_all("$ROOT/puzzles");
die "No puzzles found in $ROOT/puzzles\n" unless @PUZZLES;

my %SECTORS = (
    1 => { name => 'The Airlock',      topic => 'Perl fundamentals' },
    2 => { name => 'The Cargo Hold',   topic => 'Data structures' },
    3 => { name => 'The Signal Tower', topic => 'Regular expressions & text processing' },
    4 => { name => 'The Machine Room', topic => 'System administration' },
    5 => { name => 'The Launch Bay',   topic => 'DevOps automation' },
);

my @RANKS = (
    [    0, 'Stowaway' ],
    [  150, 'Intern' ],
    [  400, 'Junior Admin' ],
    [  800, 'Sysadmin' ],
    [ 1300, 'DevOps Engineer' ],
    [ 1900, 'Site Reliability Engineer' ],
    [ 2400, 'Perl Monk' ],
);

my $save = load_save();
set_color(defined $save->{color} ? $save->{color} : (-t STDOUT && !exists $ENV{NO_COLOR}));

my %COMMANDS = (
    help     => \&cmd_help,     '?' => \&cmd_help,
    look     => \&cmd_look,     l   => \&cmd_look,
    lesson   => \&cmd_lesson,
    task     => \&cmd_task,     t   => \&cmd_task,
    run      => \&cmd_run,      r   => \&cmd_run,
    check    => \&cmd_check,    c   => \&cmd_check,
    hint     => \&cmd_hint,     h   => \&cmd_hint,
    solution => \&cmd_solution,
    try      => \&cmd_try,
    edit     => \&cmd_edit,     e   => \&cmd_edit,
    map      => \&cmd_map,      m   => \&cmd_map,
    go       => \&cmd_go,
    next     => \&cmd_next,     n   => \&cmd_next,
    codex    => \&cmd_codex,
    reset    => \&cmd_reset,
    status   => \&cmd_status,
    where    => \&cmd_where,
    color    => \&cmd_color,    colour => \&cmd_color,
);

my $cmd = shift @ARGV // '';
if    ($cmd eq '')                  { play() }
elsif ($cmd eq 'check')             { cmd_check() }
elsif ($cmd eq 'run')               { cmd_run(join ' ', @ARGV) }
elsif ($cmd eq 'status')            { cmd_status() }
elsif ($cmd eq 'selftest')          { selftest(@ARGV) }
elsif ($cmd =~ /^(-h|--help|help)$/) { usage() }
else  { die "Unknown command '$cmd'. Try: perl outpost.pl help\n" }
exit 0;

# =================================================================== game ==

sub play {
    if (!$save->{name}) { intro() }
    else {
        print banner();
        printf "  Welcome back, %s.  Rank: %s  (%d XP)   Rooms solved: %d/%d\n\n",
            c('em', $save->{name}), c('title', rank_for(total_xp())), total_xp(),
            scalar keys %{ $save->{solved} }, scalar @PUZZLES;
    }
    enter_room(current());

    while (1) {
        my $p = current();
        print "\n", c('prompt', sprintf('[%02d %s] > ', $p->{num}, $p->{title}));
        my $line = <STDIN>;
        last unless defined $line;
        $line =~ s/^\s+|\s+$//g;
        next if $line eq '';
        my ($word, $rest) = split /\s+/, $line, 2;
        $word = lc $word;
        last if $word =~ /^(quit|exit|q|bye)$/;
        if (my $handler = $COMMANDS{$word}) {
            $handler->($rest // '');
        }
        elsif ($line =~ /^(print|say|my)\b/) {
            print render("DROM: That looks like Perl! To run a snippet, put `try` in front: `try $line`");
        }
        else {
            print render("DROM: *tilts head* I don't know `$word`. Type `help` for commands.");
        }
    }
    save_game();
    print "\n", render("DROM: Progress saved. Come back soon, $save->{name} -- the outpost needs you.");
}

sub intro {
    print banner();
    print render(<<'TEXT');
The sandstorm hit Outpost Oasis-7 three days ago. Since then: silence.
No telemetry. No supply-drone launches. No reply to HQ.

You are the on-call engineer they could reach. The transport drops you at
the outer airlock at dawn and leaves before the dust settles.

Something clanks behind you. A battered maintenance droid shaped like a
camel unfolds itself from a sand drift, blinking its single amber eye.

DROM: Unit DROM-1. Maintenance and automation. Welcome, engineer!
DROM: Every system here runs on Perl scripts, and the storm scrambled
DROM: most of them. I can read Perl, but my hooves can't type.
DROM: You will write the code. I will teach you. Deal?
TEXT
    my $name = ask("\n" . c('drom', 'DROM:') . ' What should I call you?', 'Engineer');
    $name =~ s/[^\w .'-]//g;
    $save->{name} = length $name ? $name : 'Engineer';
    $save->{started} = time;
    save_game();
    print "\n", render(<<"TEXT");
DROM: Pleased to meet you, $save->{name}. Here is how we'll work:

# How to play
Every room of the outpost is a puzzle. In each room:

  1. Read the `lesson` (a Perl concept) and your mission (`task`).
  2. Open your script in any editor -- `edit` opens it for you, and `task`
     shows where it lives. It is an ordinary Perl file in workspace/.
  3. Type `run` to run it on the example data and see what it prints.
  4. Type `check` to test it against hidden test cases. Pass them all and
     the door opens.

Stuck? `hint` gives a nudge (it costs a little XP). `try say 6*7` runs a
quick snippet of Perl. `help` lists every command. Your progress saves
automatically -- type `quit` whenever you like.
TEXT
    pause_enter('[ press Enter to approach the airlock ]');
}

sub banner {
    return c('title', <<'ART') . "\n";

     ___________________________________________________________________
    |                                                                   |
    |     O U T P O S T     O A S I S - 7                               |
    |     a Perl adventure in text, systems & automation                |
    |___________________________________________________________________|

            ___
           / o \__
           \   ___)      _.--._    _.--._
            | |        .'      '..'      '.
            | |       /                    \
            |  \_____/     D R O M - 1      |
             \                             /
              '-.______________________.-'
                 ||   ||         ||   ||
                [__] [__]       [__] [__]
ART
}

# Arrive in a room. First visit: story, lesson and task in sequence.
sub enter_room {
    my ($p) = @_;
    $save->{current} = $p->{num};
    ensure_workspace($p);
    my $first = !$save->{seen}{ $p->{id} }++;
    save_game();

    print "\n", room_box($p), "\n", render($p->{story}), "\n";
    if ($first) {
        my $in = pause_enter('[ Enter: read the lesson   s: skip to the mission ]');
        return unless defined $in;
        if ($in !~ /^s/i) {
            print "\n", hr(), render($p->{lesson}), hr();
            $in = pause_enter('[ Enter: see your mission ]');
            return unless defined $in;
        }
        print "\n";
        show_task($p);
    }
    else {
        print render("DROM: You're back in $p->{room}. Type `task` for the mission or `lesson` to review.");
    }
}

sub room_box {
    my ($p) = @_;
    my $s = $SECTORS{ $p->{sector} };
    my $tag = $save->{solved}{ $p->{id} } ? '  [SOLVED]' : '';
    return box(sprintf('ROOM %02d  %s%s', $p->{num}, $p->{title}, $tag),
               "Sector $p->{sector}: $s->{name}");
}

sub show_task {
    my ($p) = @_;
    my $ex = example_case($p);
    print c('head', 'MISSION'), "\n", render($p->{task}), "\n";
    print c('head', 'YOUR SCRIPT'), "\n";
    print '  ', c('code', 'workspace/' . $p->{id} . '/' . script_name($p)), "\n";
    print '  ', c('dim', display_path(player_file($p))), "\n";
    print c('head', 'HOW IT RUNS'), "\n";
    print '  ', c('code', $_), "\n" for run_lines($p, $ex, 1);
    print "\n", render("DROM: `edit` opens the script, `run` tries it on the example, `check` tests it for real.");
}

# ============================================================== commands ==

sub cmd_help {
    print "\n", c('head', 'COMMANDS'), "\n", render(<<'TEXT');
  `look`          re-read this room's story              (l)
  `lesson`        the Perl lesson for this room
  `task`          your mission and where your script is  (t)
  `edit`          open your script in an editor          (e)
  `run`           run your script on the example data    (r)
  `run failed`    re-run the last test case that failed
  `check`         test your script for real              (c)
  `hint`          a nudge in the right direction (-20 XP) (h)
  `solution`      reveal the reference solution (most XP lost)
  `try CODE`      run a Perl snippet, e.g.  try say uc "hi"
  `try`           (alone) type several lines of Perl, blank line to run
  `codex`         your Perl cheat sheet, one entry per solved room
  `map`           outpost map and progress               (m)
  `go N`          travel to room N
  `next`          continue to the next room              (n)
  `reset`         restore this room's example data files
  `reset script`  start this room's script over (old one kept as .bak)
  `where`         show the workspace folder for this room
  `status`        your rank and XP
  `color off`     turn colours off (or on)
  `quit`          save and leave                         (q)
TEXT
    print render("DROM: The first room of every sector is always open, so you can `go` straight to a topic you want.");
}

sub cmd_look   { my $p = current(); print "\n", room_box($p), "\n", render($p->{story}) }
sub cmd_lesson { my $p = current(); print "\n", hr(), render($p->{lesson}), hr() }
sub cmd_task   { print "\n"; show_task(current()) }

sub cmd_where {
    my $p = current();
    ensure_workspace($p);
    print render("DROM: This room's files live in:"), '  ', c('code', display_path(ws_dir($p))), "\n";
}

sub cmd_check {
    my $p = current();
    ensure_workspace($p);
    my $script = player_file($p);
    warn_if_unsaved($p, $script);
    print c('dim', "DROM plugs your script into the test rig...\n");
    $save->{attempts}{ $p->{id} }++;
    save_game();
    my $res = Outpost::Runner::check(
        puzzle    => $p,
        player    => $script,
        reference => reference_file($p),
        work      => "$STATE_DIR/sandbox",
        cases     => [ Outpost::Puzzle::cases($p, time ^ ($$ << 4)) ],
    );
    if ($res->{ok}) { on_solved($p, $res) }
    else            { show_failure($p, $res) }
}

sub cmd_run {
    my ($arg) = @_;
    my $p = current();
    ensure_workspace($p);
    my $script = player_file($p);
    return print render("DROM: I can't find your script at `" . display_path($script) . "`. Type `reset script` to recreate it.")
        unless -e $script;
    warn_if_unsaved($p, $script);

    my ($case, $label) = (example_case($p), 'example');
    if (($arg // '') =~ /^fail/i) {
        $case = load_failed($p)
            or return print render("DROM: No failed test is saved for this room. `run` alone uses the example.");
        $label = 'last failed test';
    }
    print c('dim', "Running on the $label:"), "\n";
    print c('dim', '$ ' . $_), "\n" for run_lines($p, $case);
    my $dir = "$STATE_DIR/sandbox/run";
    my $r   = Outpost::Runner::execute($p, $case, $script, $dir);
    print hr();
    if (length $r->{stdout}) {
        my @lines = split /\n/, $r->{stdout};
        print "$_\n" for @lines[0 .. min($#lines, 79)];
        print c('dim', '... (' . (@lines - 80) . " more lines)\n") if @lines > 80;
    }
    else {
        print c('dim', "(no output)\n");
    }
    print hr();
    if ($r->{timed_out}) {
        print c('bad', "Stopped after $p->{timeout} seconds."), " Infinite loop, or waiting for input that never comes?\n";
    }
    show_stderr($p, $r->{stderr}) if $r->{stderr} =~ /\S/;
    if ($r->{exit} || $p->{check_exit}) {
        print c($r->{exit} ? 'warn' : 'dim', "exit code: $r->{exit}"), "\n";
    }
    show_file_changes($case, $r->{tree});
}

sub cmd_hint {
    my $p = current();
    my @hints = @{ $p->{hints} };
    return print render("DROM: I have no hints for this one. Try `lesson` again.") unless @hints;
    my $shown = $save->{hints}{ $p->{id} } // 0;
    if ($shown >= @hints) {
        print render("DROM: That's all my hints. Here they are again:");
    }
    else {
        $shown++;
        $save->{hints}{ $p->{id} } = $shown unless $save->{solved}{ $p->{id} };
        save_game();
    }
    for my $i (0 .. $shown - 1) {
        print "\n", c('warn', 'HINT ' . ($i + 1) . '/' . @hints), "\n", render($hints[$i]);
    }
    print "\n", render("DROM: Still stuck after every hint? `solution` shows my reference answer.")
        if $shown >= @hints;
}

sub cmd_solution {
    my $p = current();
    my $id = $p->{id};
    unless ($save->{solved}{$id} || $save->{peeked}{$id}) {
        my $ans = ask(render("DROM: Reveal my solution? You'll still need to `check` your own script, and\n"
                           . "DROM: this room will only be worth 20 XP. Type `yes` to reveal:"), 'no');
        return print render("DROM: Good call. Struggle builds understanding.") unless $ans =~ /^y/i;
        $save->{peeked}{$id} = 1;
        save_game();
    }
    print "\n", c('head', "REFERENCE SOLUTION -- $p->{title}"), "\n", hr();
    print c('code', $p->{solution});
    print hr(), render("DROM: There's More Than One Way To Do It (TMTOWTDI) -- yours can differ and still pass.");
}

sub cmd_try {
    my ($code) = @_;
    if (!length $code) {
        print render("DROM: Type Perl code. A blank line runs it. (`use strict`, `use warnings` and `say` are already on.)");
        my @lines;
        while (1) {
            print c('dim', '... ');
            my $l = <STDIN>;
            last unless defined $l;
            $l =~ s/\r?\n\z//;
            last if $l eq '';
            push @lines, $l;
        }
        $code = join "\n", @lines;
        return unless length $code;
    }
    my $file = "$STATE_DIR/try.pl";
    Outpost::Runner::write_file($file, "use strict;\nuse warnings;\nuse feature 'say';\n#line 1 \"try\"\n$code\n;\n");
    my $r = Outpost::Runner::spawn(args => [$file], cwd => $STATE_DIR, stdin => '',
                                   tmp => "$STATE_DIR/try.io", timeout => 5);
    print $r->{stdout};
    print "\n" if length $r->{stdout} && $r->{stdout} !~ /\n\z/;
    print c('dim', "(no output -- did you forget print or say?)\n") unless length $r->{stdout} || $r->{stderr} =~ /\S/;
    print c('bad', "Stopped after 5 seconds -- infinite loop?\n") if $r->{timed_out};
    show_stderr(undef, $r->{stderr}) if $r->{stderr} =~ /\S/;
}

sub cmd_edit {
    my $p = current();
    ensure_workspace($p);
    my $file = player_file($p);
    if (my $ed = $ENV{VISUAL} || $ENV{EDITOR}) {
        system(split(' ', $ed), $file);
        return;
    }
    if ($^O =~ /^(msys|cygwin|MSWin32)$/) {
        my $win    = display_path($file);
        my $editor = find_in_path('code') ? 'code' : 'notepad';
        local $ENV{MSYS2_ARG_CONV_EXCL} = '*';
        if ($^O eq 'MSWin32') { system(qq{start "" $editor "$win"}) }
        else                  { system('cmd.exe', '/c', 'start', '', $editor, $win) }
        print render("DROM: Opened `" . script_name($p) . "` in " . ($editor eq 'code' ? 'VS Code' : 'Notepad')
            . ". Save it, then come back and type `run` or `check`.");
    }
    elsif ($^O eq 'darwin') { system('open', '-t', $file) }
    else                    { system('xdg-open', $file) }
}

sub cmd_map {
    my %stat;
    for my $p (@PUZZLES) {
        my $s = $stat{ $p->{sector} } ||= { done => 0, total => 0 };
        $s->{total}++;
        $s->{done}++ if $save->{solved}{ $p->{id} };
    }
    my $w = 18;    # inner width of a sector box
    my $cell = sub {
        my $n = shift;
        my $s = $stat{$n} || { done => 0, total => 0 };
        my $bar = ('#' x $s->{done}) . ('.' x ($s->{total} - $s->{done}));
        my $here = current()->{sector} == $n ? '*' : ' ';
        return (sprintf("%-${w}s", "$here$n " . uc substr($SECTORS{$n}{name}, 4)),
                sprintf("%-${w}s", "   [$bar] $s->{done}/$s->{total}"));
    };
    my @c    = map { [ $cell->($_) ] } 1 .. 5;
    my $edge = '+' . ('-' x $w) . '+';
    my $half = ('-' x (($w - 2) / 2));
    my $join = "+$half++$half+";              # box edge with a corridor leaving it
    my $gap  = ' ' x 6;
    my $in   = ' ' x (length($edge) + length($gap));
    my @map  = (
        "$edge$gap$edge$gap$edge",
        "|$c[0][0]|======|$c[1][0]|======|$c[2][0]|",
        "|$c[0][1]|$gap|$c[1][1]|$gap|$c[2][1]|",
        "$edge$gap$edge$gap$join",
        $in x 2 . (' ' x (length($half) + 1)) . '||',
        "$in$edge$gap$join",
        "$in|$c[4][0]|======|$c[3][0]|",
        "$in|$c[4][1]|$gap|$c[3][1]|",
        "$in$edge$gap$edge",
    );
    print "\n", c('title', '                       OUTPOST OASIS-7  --  SITE MAP'), "\n\n";
    print c('room', "   $_"), "\n" for @map;
    print "\n";
    my $sector = 0;
    for my $p (@PUZZLES) {
        if ($p->{sector} != $sector) {
            $sector = $p->{sector};
            print "  ", c('head', "Sector $sector: $SECTORS{$sector}{name}"), c('dim', " -- $SECTORS{$sector}{topic}"), "\n";
        }
        my $mark = $save->{solved}{ $p->{id} } ? c('ok', '[x]')
                 : $p->{num} == current()->{num} ? c('warn', '[>]')
                 : unlocked($p) ? '[ ]' : c('dim', '[-]');
        my $note = $p->{num} == current()->{num} ? c('warn', '  <- you are here') : '';
        my $title = sprintf '%02d  %s', $p->{num}, $p->{title};
        print "    $mark ", (unlocked($p) ? $title : c('dim', $title)), $note, "\n";
    }
    print "\n", c('dim', "  [x] solved  [>] current  [ ] open  [-] locked    * = your sector    go N to travel\n");
}

sub cmd_go {
    my ($arg) = @_;
    my ($n) = ($arg // '') =~ /(\d+)/;
    return print render("DROM: Go where? Give a room number, e.g. `go 6`. (`map` lists them.)") unless $n;
    my $p = $PUZZLES[ $n - 1 ];
    return print render("DROM: There's no room $n. Rooms run from 1 to " . @PUZZLES . '.') unless $n >= 1 && $p;
    return print render("DROM: Room $n is still locked. Solve the room before it first -- or start any sector at its first room.")
        unless unlocked($p);
    enter_room($p);
}

sub cmd_next {
    my $p = current();
    return print render("DROM: The door to the next room is still sealed. `check` your script first!")
        unless $save->{solved}{ $p->{id} };
    my $n = $PUZZLES[ $p->{num} ];
    return print render("DROM: This was the last room. You did it! Type `status` to admire your rank.") unless $n;
    enter_room($n);
}

sub cmd_codex {
    my ($arg) = @_;
    my @known = grep { $save->{solved}{ $_->{id} } || $_->{num} == current()->{num} } @PUZZLES;
    if (my ($n) = ($arg // '') =~ /(\d+)/) {
        my ($p) = grep { $_->{num} == $n } @known;
        return print render("DROM: You haven't unlocked codex entry $n yet.") unless $p;
        print "\n", c('head', sprintf('CODEX %02d -- %s', $p->{num}, $p->{title})), "\n", hr(), render($p->{codex}), hr();
        return;
    }
    print "\n", c('head', 'THE PERL CODEX'), c('dim', '  (codex N to read an entry)'), "\n";
    printf "  %02d  %s\n", $_->{num}, $_->{title} for @known;
    print "\n", render("DROM: The whole codex is also saved as `workspace/CODEX.txt` -- your personal Perl cheat sheet.");
}

sub cmd_reset {
    my ($arg) = @_;
    my $p = current();
    if (($arg // '') =~ /script/) {
        my $file = player_file($p);
        if (-e $file) {
            rename $file, "$file.bak" or return print "Could not back up $file: $!\n";
            print render("DROM: Your old script is saved as `" . script_name($p) . ".bak`.");
        }
        Outpost::Runner::write_file($file, $p->{starter});
        print render("DROM: Fresh starter script written.");
        return;
    }
    install_example($p, example_case($p));
    print render("DROM: Example data files restored in `workspace/$p->{id}/`. (Use `reset script` to restart your script.)");
}

sub cmd_status {
    my $xp     = total_xp();
    my $solved = scalar keys %{ $save->{solved} };
    my ($next) = grep { $_->[0] > $xp } @RANKS;
    print "\n", c('head', 'ENGINEER STATUS'), "\n";
    printf "  Name:    %s\n", $save->{name} // 'Engineer';
    printf "  Rank:    %s\n", c('title', rank_for($xp));
    printf "  XP:      %d%s\n", $xp, $next ? sprintf('  (%d more for %s)', $next->[0] - $xp, $next->[1]) : '';
    printf "  Rooms:   %d of %d solved\n", $solved, scalar @PUZZLES;
    printf "  Hints:   %d used\n", sum0(values %{ $save->{hints} });
    printf "  Current: room %02d, %s\n", current()->{num}, current()->{title};
}

sub cmd_color {
    my ($arg) = @_;
    my $on = ($arg // '') =~ /off|no|0/i ? 0 : 1;
    $save->{color} = $on;
    set_color($on);
    save_game();
    print render("DROM: Colours " . ($on ? 'on' : 'off') . '.');
}

# =============================================================== results ==

sub on_solved {
    my ($p, $res) = @_;
    my $id = $p->{id};
    my $before = total_xp();
    my $fresh  = !$save->{solved}{$id};
    if ($fresh) {
        my $hints = $save->{hints}{$id} // 0;
        my $xp = $save->{peeked}{$id} ? 20 : max(30, 100 - 20 * $hints);
        $xp += 10 if !$save->{peeked}{$id} && ($save->{attempts}{$id} // 0) == 1;
        $save->{solved}{$id} = { xp => $xp, at => time, hints => $hints };
        save_game();
        write_codex_file();
    }
    print "\n", c('ok', "  *** ALL $res->{total} TESTS PASSED ***"), "\n";
    if ($res->{warnings}) {
        print render("DROM: It passed, but your script also printed warnings. Worth a look:");
        show_stderr($p, $res->{warnings});
    }
    print "\n", render($p->{success}), "\n";
    return print render("DROM: (Already solved -- your XP for this room stays the same.)") unless $fresh;

    my $gained = $save->{solved}{$id}{xp};
    my $after  = total_xp();
    print c('ok', "  +$gained XP"), sprintf("   total %d XP, rank: %s\n", $after, c('title', rank_for($after)));
    print c('ok', '  First try bonus included!'), "\n" if ($save->{attempts}{$id} // 0) == 1 && !$save->{peeked}{$id};
    if (rank_for($after) ne rank_for($before)) {
        my $rank = rank_for($after);
        my $an   = $rank =~ /^[AEIOU]/ ? 'an' : 'a';
        print "\n", c('title', "  >>> RANK UP: you are now $an $rank! <<<"), "\n";
    }
    print render("  New codex entry unlocked: `codex $p->{num}`");

    my $next = $PUZZLES[ $p->{num} ];
    if (!$next || $next->{sector} != $p->{sector}) {
        print "\n", c('title', "  === SECTOR $p->{sector} RESTORED: $SECTORS{ $p->{sector} }{name} ==="), "\n";
    }
    if (scalar(keys %{ $save->{solved} }) == @PUZZLES) { finale() }
    elsif ($next) { print "\n", render("DROM: The next door slides open. Type `next` when you're ready.") }
}

sub finale {
    my $xp = total_xp();
    print "\n", c('title', <<"END");
   ================================================================
        OUTPOST OASIS-7 IS FULLY OPERATIONAL
   ================================================================
END
    print render(<<"TEXT");

The uplink hums. Somewhere far away, HQ's dashboards turn green one by
one. The supply drones lift off into a clear desert sky.

DROM: $save->{name}... you came here not knowing Perl. Now you parse logs,
DROM: audit users, rotate files, render configs and run pipelines.
DROM: Final rank: ${\ rank_for($xp)}, with $xp XP. I am proud of you.

# Where to go next
  perldoc perlintro      the official tour (run it in Git Bash)
  perldoc perlretut      the regex tutorial
  Learning Perl          the classic "llama book" (O'Reilly)
  Modern Perl            by chromatic, free at modernperlbooks.com
  metacpan.org           200,000+ modules: Path::Tiny, Mojolicious, DBI...
  perlmonks.org          ask questions, read wisdom

And read this game's own source in `lib/Outpost/` -- you know enough now.
TEXT
}

sub show_failure {
    my ($p, $res) = @_;
    my $stage = $res->{stage};
    if ($stage eq 'missing') {
        return print render("DROM: Your script is missing! Type `reset script` to recreate `" . script_name($p) . "`.");
    }
    if ($stage eq 'syntax') {
        print c('bad', "COMPILE ERROR"), " -- Perl couldn't even start your script.\n";
        show_stderr($p, $res->{stderr});
        return;
    }
    if ($stage eq 'require') {
        print c('bad', "NOT YET"), "\n", render("DROM: $res->{message}");
        return;
    }

    my $case = $res->{case};
    printf "%s %s\n\n", c('bad', sprintf('TEST %d of %d FAILED', $res->{index} + 1, $res->{total})),
        c('dim', "($case->{name})");
    describe_case($p, $case);
    for my $pr (@{ $res->{problems} }) {
        my $t = $pr->{type};
        if ($t eq 'timeout') {
            print c('bad', "Your script was still running after $pr->{seconds} seconds, so DROM pulled the plug."), "\n";
            print render("DROM: Usually an infinite loop: a `while` whose condition never becomes false.");
        }
        elsif ($t eq 'stdout') {
            print c('em', 'Output mismatch:'), "\n", side_by_side($pr->{exp}, $pr->{got}), "\n";
        }
        elsif ($t eq 'exit') {
            print c('em', "Exit code: expected $pr->{exp}, yours was $pr->{got}."), "\n";
            print render("DROM: Set the exit code with `exit N;` (0 means success). `die` exits with 255.\n");
        }
        elsif ($t eq 'file') {
            my $f = $pr->{path};
            if    ($pr->{kind} eq 'missing') { print c('em', "File `$f` should exist after your script runs, but it doesn't."), "\n\n" }
            elsif ($pr->{kind} eq 'extra')   { print c('em', "File `$f` exists after your script runs, but it shouldn't."), "\n\n" }
            elsif ($pr->{kind} eq 'badjson') { print c('em', "File `$f` isn't valid JSON:"), " $pr->{error}\n" }
            else  { print c('em', "Contents of file `$f` don't match:"), "\n", side_by_side($pr->{exp}, $pr->{got}), "\n" }
        }
    }
    if ($res->{got}{stderr} =~ /\S/ && !grep { $_->{type} eq 'timeout' } @{ $res->{problems} }) {
        show_stderr($p, $res->{got}{stderr});
    }
    save_failed($p, $case);
    print render("DROM: This test's input is saved in `workspace/$p->{id}/failed-case/`. Type `run failed` to replay it.");
}

sub describe_case {
    my ($p, $case) = @_;
    print c('dim', 'How it ran: '), c('code', $_), "\n" for run_lines($p, $case);
    if (defined $case->{stdin} && length $case->{stdin}) {
        my @lines = split /\n/, $case->{stdin};
        print c('dim', 'Input (STDIN):'), "\n";
        print c('dim', '  | '), $_, "\n" for @lines[0 .. min($#lines, 11)];
        print c('dim', '  | ... (' . (@lines - 12) . " more lines)\n") if @lines > 12;
    }
    my @files = sort grep { !m{/$} } keys %{ $case->{files} || {} };
    if (@files) {
        my $list = join ', ', @files[0 .. min($#files, 7)];
        $list .= ', ... (' . (@files - 8) . ' more)' if @files > 8;
        print c('dim', 'Input files: '), $list, "\n";
    }
    print "\n";
}

sub side_by_side {
    my ($exp, $got) = @_;
    my $n = max(scalar @$exp, scalar @$got);
    my $first = 0;
    $first++ while $first < $n && defined $exp->[$first] && defined $got->[$first]
                   && $exp->[$first] eq $got->[$first];
    my ($from, $to) = (0, $n - 1);
    ($from, $to) = (max(0, $first - 4), min($n - 1, $first + 10)) if $n > 18;
    my $w = 33;
    my $fit = sub {
        my $s = shift;
        return c('dim', sprintf "%-${w}s", '(no line)') unless defined $s;
        $s =~ s/\t/\\t/g;
        $s = substr($s, 0, $w - 1) . '~' if length $s > $w;
        return sprintf "%-${w}s", $s;
    };
    my $out = c('dim', sprintf("        %-${w}s   %s\n", 'EXPECTED', 'YOURS'));
    $out .= c('dim', "   ...\n") if $from > 0;
    for my $i ($from .. $to) {
        my ($e, $g) = ($exp->[$i], $got->[$i]);
        my $same = defined $e && defined $g && $e eq $g;
        my $row  = sprintf('%s %3d  %s | %s', $same ? '  ' : '>>', $i + 1, $fit->($e), $fit->($g));
        $out .= ($same ? $row : c('warn', $row)) . "\n";
    }
    $out .= c('dim', "   ...\n") if $to < $n - 1;
    if ($first < $n) {
        my $q = sub { defined $_[0] ? "\"$_[0]\"" : '(nothing)' };
        $out .= sprintf "\n  First difference on line %d:\n    expected: %s\n    yours:    %s\n",
            $first + 1, c('ok', $q->($exp->[$first])), c('bad', $q->($got->[$first]));
        my %want = map { $_ => 1 } @$exp;
        my $split = grep { !$want{ $got->[$_] } && $want{ $got->[$_] . $got->[ $_ + 1 ] } } 0 .. $#$got - 1;
        if (!@$got) {
            $out .= render("DROM: Your script printed nothing at all. Did it `print`? Did it read its input?");
        }
        elsif ($split) {
            $out .= render("DROM: One of your lines is broken in two. Classic missing `chomp` -- the newline from the input is still on the end of your variable.");
        }
        elsif (defined $exp->[$first] && defined $got->[$first] && lc $exp->[$first] eq lc $got->[$first]) {
            $out .= render("DROM: Only upper/lower case differs on that line.");
        }
        elsif (defined $exp->[$first] && defined $got->[$first]
               && ($exp->[$first] =~ s/\s+/ /gr) eq ($got->[$first] =~ s/\s+/ /gr)) {
            $out .= render("DROM: Only the spacing differs on that line.");
        }
    }
    return $out;
}

sub show_stderr {
    my ($p, $stderr) = @_;
    my $text = $stderr;
    if ($p) {
        my $file = player_file($p);
        my $name = script_name($p);
        $text =~ s/\Q$file\E/$name/g;
    }
    $text =~ s{\S*/\.outpost/sandbox/\w+/}{}g;
    my @lines = split /\n/, $text;
    print c('warn', 'Errors / warnings from your script:'), "\n";
    print c('warn', '  ! '), $_, "\n" for @lines[0 .. min($#lines, 14)];
    print c('warn', '  ! ... (' . (@lines - 15) . " more lines)\n") if @lines > 15;
    print "\n", render("DROM: $_") for Outpost::Runner::explain($stderr);
}

sub show_file_changes {
    my ($case, $tree) = @_;
    my %before = map { $_ => $case->{files}{$_} } grep { !m{/$} } keys %{ $case->{files} || {} };
    my (@new, @changed, @gone);
    for my $f (sort keys %$tree) {
        if (!exists $before{$f})             { push @new, $f }
        elsif ($before{$f} ne $tree->{$f})   { push @changed, $f }
    }
    @gone = grep { !exists $tree->{$_} } sort keys %before;
    return unless @new || @changed || @gone;
    print "\n", c('head', 'Files after your script ran:'), "\n";
    print c('ok', "  + created  $_"), "\n" for @new;
    print c('warn', "  ~ changed  $_"), "\n" for @changed;
    print c('bad', "  - deleted  $_"), "\n" for @gone;
    my @show = (@new, @changed);
    return if @show > 6;
    for my $f (@show) {
        my @lines = split /\n/, $tree->{$f};
        print "\n", c('dim', "  --- $f ---"), "\n";
        print c('dim', '  | '), $_, "\n" for @lines[0 .. min($#lines, 11)];
        print c('dim', '  | ... (' . (@lines - 12) . " more lines)\n") if @lines > 12;
        print c('dim', "  | (empty file)\n") unless @lines;
    }
}

# ============================================================= workspace ==

sub ws_dir      { "$WORKSPACE/$_[0]{id}" }
sub script_name { $_[0]{mode} eq 'oneliner' ? 'oneliner.txt' : 'solve.pl' }
sub player_file { ws_dir($_[0]) . '/' . script_name($_[0]) }

sub example_case {
    my ($p) = @_;
    return $p->{_example} //= (Outpost::Puzzle::cases($p, 1))[0];
}

sub reference_file {
    my ($p) = @_;
    my $path = "$STATE_DIR/ref/$p->{id}" . ($p->{mode} eq 'oneliner' ? '.txt' : '.pl');
    Outpost::Runner::write_file($path, $p->{solution});
    return $path;
}

# If the script on disk is still exactly the starter, the player has almost
# certainly edited it in an editor tab without saving. Say so, instead of
# silently running the starter again.
sub warn_if_unsaved {
    my ($p, $script) = @_;
    my $disk = Outpost::Runner::read_file($script);
    return unless defined $disk && defined $p->{starter};
    my $starter = $p->{starter};
    s/\r\n?/\n/g for $disk, $starter;
    return unless $disk eq $starter;
    print render("DROM: Heads up -- `" . script_name($p) . "` on disk is still the untouched starter. "
        . "If you've been editing it, SAVE the file first (Ctrl+S). In VS Code an unsaved tab "
        . "shows a dot where the X should be. (`where` shows the exact file I run.)");
}

sub ensure_workspace {
    my ($p) = @_;
    my $dir = ws_dir($p);
    make_path($dir) unless -d $dir;
    my $ex = example_case($p);
    my $script = player_file($p);
    Outpost::Runner::write_file($script, $p->{starter}) unless -e $script;
    Outpost::Runner::write_file("$dir/TASK.txt", task_txt($p, $ex));
    Outpost::Runner::write_file("$dir/LESSON.txt", plain($p->{lesson}) . "\n");
    unless ($save->{ws_ready}{ $p->{id} }) {
        install_example($p, $ex);
        $save->{ws_ready}{ $p->{id} } = 1;
        save_game();
    }
}

sub install_example {
    my ($p, $ex) = @_;
    my $dir   = ws_dir($p);
    my $files = $ex->{files} || {};
    my %top   = map { (split m{/}, $_)[0] => 1 } keys %$files;
    for my $t (keys %top) {
        if    (-d "$dir/$t") { remove_tree("$dir/$t") }
        elsif (-e "$dir/$t") { unlink "$dir/$t" }
    }
    for my $rel (sort keys %$files) {
        if ($rel =~ m{/$}) { make_path("$dir/$rel"); next }
        Outpost::Runner::write_file("$dir/$rel", $files->{$rel});
    }
    Outpost::Runner::write_file("$dir/input.txt", $ex->{stdin}) if defined $ex->{stdin};
}

sub task_txt {
    my ($p, $ex) = @_;
    my $title = sprintf 'ROOM %02d :: %s   (Sector %d: %s)', $p->{num}, $p->{title},
        $p->{sector}, $SECTORS{ $p->{sector} }{name};
    my $txt = "$title\n" . ('=' x length $title) . "\n\n" . plain($p->{task}) . "\n\n";
    $txt .= "YOUR SCRIPT\n  " . script_name($p) . " (in this folder)\n\n";
    $txt .= "HOW THE GAME RUNS IT (on the example data in this folder)\n";
    $txt .= "  $_\n" for run_lines($p, $ex, 1);
    $txt .= "\nIn the game: `run` to try it, `check` to test it, `hint` if stuck.\n";
    $txt .= "From Git Bash, in this folder, you can run the same command yourself.\n";
    return plain($txt);
}

# The shell command(s) equivalent to how a case is run.
sub run_lines {
    my ($p, $case, $generic) = @_;
    my $q = sub { my $s = shift; $s =~ /^[\w.\/=:+,-]+\z/ ? $s : "'" . ($s =~ s/'/'\\''/gr) . "'" };
    my $env = join '', map { "$_=" . $q->($case->{env}{$_}) . ' ' } sort keys %{ $case->{env} || {} };
    my $in  = defined $case->{stdin} && length $case->{stdin} ? ' < input.txt' : '';
    if ($p->{mode} eq 'oneliner') {
        my @cmds = $generic ? () : map { s/^\s*(?:perl\s+)?//r }
            grep { !/^\s*(#|$)/ } split /\r?\n/, Outpost::Runner::read_file(player_file($p)) // '';
        return @cmds ? map { "perl $_$in" } @cmds : ("perl <each line of oneliner.txt>$in");
    }
    my $args = join '', map { ' ' . $q->($_) } @{ $case->{args} || [] };
    return ("${env}perl solve.pl$args$in");
}

sub save_failed {
    my ($p, $case) = @_;
    my $dir = ws_dir($p) . '/failed-case';
    remove_tree($dir) if -d $dir;
    make_path($dir);
    for my $rel (sort keys %{ $case->{files} || {} }) {
        if ($rel =~ m{/$}) { make_path("$dir/$rel"); next }
        Outpost::Runner::write_file("$dir/$rel", $case->{files}{$rel});
    }
    Outpost::Runner::write_file("$dir/STDIN.txt", $case->{stdin}) if defined $case->{stdin};
    Outpost::Runner::write_file("$dir/ARGS.txt", join("\n", @{ $case->{args} }) . "\n") if $case->{args};
    my %plain = map { $_ => $case->{$_} } grep { !/^_/ } keys %$case;
    Outpost::Runner::write_file("$STATE_DIR/failed/$p->{id}.json", JSON::PP->new->canonical->encode(\%plain));
}

sub load_failed {
    my ($p) = @_;
    my $json = Outpost::Runner::read_file("$STATE_DIR/failed/$p->{id}.json") // return;
    return eval { JSON::PP->new->decode($json) };
}

sub write_codex_file {
    my $txt = "THE PERL CODEX -- your cheat sheet from Outpost Oasis-7\n"
            . "=======================================================\n\n";
    for my $p (grep { $save->{solved}{ $_->{id} } } @PUZZLES) {
        my $h = sprintf '%02d. %s', $p->{num}, $p->{title};
        $txt .= "$h\n" . ('-' x length $h) . "\n" . plain($p->{codex}) . "\n\n";
    }
    Outpost::Runner::write_file("$WORKSPACE/CODEX.txt", $txt);
}

# ================================================================== state ==

sub load_save {
    my $s = {};
    if (-e $SAVE_FILE) {
        $s = eval { JSON::PP->new->decode(Outpost::Runner::read_file($SAVE_FILE)) }
            || do { warn "Save file was unreadable; starting a new game.\n"; {} };
    }
    $s->{$_} ||= {} for qw(solved hints attempts peeked seen ws_ready);
    my $cur = $s->{current} // '';
    $s->{current} = 1 unless $cur =~ /^\d+$/ && $cur >= 1 && $cur <= @PUZZLES;
    return $s;
}

sub save_game {
    make_path($STATE_DIR) unless -d $STATE_DIR;
    Outpost::Runner::write_file($SAVE_FILE, JSON::PP->new->canonical->pretty->encode($save));
}

sub current  { $PUZZLES[ $save->{current} - 1 ] }
sub total_xp { sum0 map { $_->{xp} } values %{ $save->{solved} } }

sub rank_for {
    my ($xp) = @_;
    my $rank = $RANKS[0][1];
    $rank = $_->[1] for grep { $xp >= $_->[0] } @RANKS;
    return $rank;
}

sub unlocked {
    my ($p) = @_;
    return 1 if $p->{num} == 1 || $save->{solved}{ $p->{id} };
    my $prev = $PUZZLES[ $p->{num} - 2 ];
    return 1 if $save->{solved}{ $prev->{id} };
    return 1 if $prev->{sector} != $p->{sector};    # first room of a sector
    return 0;
}

# ================================================================ helpers ==

my %WINPATH;
sub display_path {
    my ($path) = @_;
    return $path unless $^O eq 'msys' || $^O eq 'cygwin';
    return $WINPATH{$path} //= do {
        my $w = '';
        if (open my $ph, '-|', 'cygpath', '-w', $path) { $w = <$ph> // ''; close $ph }
        chomp $w;
        length $w ? $w : $path;
    };
}

sub find_in_path {
    my ($prog) = @_;
    for my $dir (File::Spec->path) {
        for my $ext ('', '.exe', '.cmd', '.bat') {
            return "$dir/$prog$ext" if -f "$dir/$prog$ext";
        }
    }
    return;
}

sub usage {
    print <<'TEXT';
OUTPOST OASIS-7 -- a Perl adventure

  perl outpost.pl            start or continue the game
  perl outpost.pl check      test your current room's script
  perl outpost.pl run        run your script on the example data
  perl outpost.pl run failed re-run the last failing test
  perl outpost.pl status     show progress

Inside the game, type `help` for all commands.
TEXT
}

# Developer check: every reference solution must pass, every starter must fail.
sub selftest {
    my (@want) = @_;
    my $show  = grep { $_ eq '--show' } @want;
    my @ids   = grep { !/^--/ } @want;
    my $fails = 0;
    for my $p (@PUZZLES) {
        next if @ids && !grep { $p->{id} =~ /^\Q$_\E/ } @ids;
        my $ref = reference_file($p);
        my $ok  = 1;
        my @msgs;
        for my $seed (1 .. 4) {
            my $res = Outpost::Runner::check(puzzle => $p, player => $ref, reference => $ref,
                work => "$STATE_DIR/selftest", cases => [ Outpost::Puzzle::cases($p, $seed * 7919) ]);
            unless ($res->{ok}) { $ok = 0; push @msgs, "reference failed (seed $seed): $res->{stage}"; last }
            push @msgs, "reference warns: $res->{warnings}" if $res->{warnings};
        }
        my $starter = "$STATE_DIR/selftest-starter/$p->{id}/" . script_name($p);
        Outpost::Runner::write_file($starter, $p->{starter});
        my $sres = Outpost::Runner::check(puzzle => $p, player => $starter, reference => $ref,
            work => "$STATE_DIR/selftest", cases => [ Outpost::Puzzle::cases($p, 99) ]);
        if ($sres->{ok}) { $ok = 0; push @msgs, 'starter PASSES (it should not)' }
        elsif ($sres->{stage} eq 'syntax') { $ok = 0; push @msgs, "starter has a syntax error:\n$sres->{stderr}" }
        my @cases = Outpost::Puzzle::cases($p, 42);
        printf "%-28s %-4s %2d cases  %s\n", $p->{id}, $ok ? 'ok' : 'FAIL', scalar @cases, join('; ', @msgs);
        $fails++ unless $ok;
        if ($show) {
            my $r = Outpost::Runner::execute($p, example_case($p), $ref, "$STATE_DIR/selftest/show");
            print "    | $_\n" for split /\n/, $r->{stdout};
            print "    ! $_\n" for split /\n/, $r->{stderr};
            print "    exit $r->{exit}\n" if $r->{exit};
        }
    }
    print $fails ? "\n$fails puzzle(s) FAILED\n" : "\nAll puzzles OK\n";
    exit($fails ? 1 : 0);
}
