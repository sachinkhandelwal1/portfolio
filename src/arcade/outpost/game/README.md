# Outpost Oasis-7: a Perl adventure

A terminal adventure game that teaches you Perl by making you write it.

A sandstorm has knocked out a remote desert outpost. Every system there
runs on Perl scripts, and most of them were wiped. With DROM-1, a
camel-shaped maintenance droid, you work through the outpost room by
room. Each room is a puzzle you solve by writing a real Perl script. The
game tests your script against hidden, randomized test cases. Pass them
and the door opens.

The 25 rooms go from `print "hello"` to the kind of scripts sysadmins and
DevOps engineers write for a living: log analysers, user audits, log
rotation, service watchdogs, config templating, JSON validation, a CI
pipeline runner and an alerting engine.

## Starting the game

You don't need to install anything. Perl 5.38 comes with Git for Windows,
which is already on this machine.

- **Windows:** double-click `play.cmd`, or run `.\play.cmd` in PowerShell.
- **Git Bash, Linux or macOS:** `perl outpost.pl`

Your progress saves automatically. Type `quit` to leave and run the game
again to pick up where you stopped.

## How to play

1. Each room shows a short story, a **lesson** that teaches one Perl
   concept, and your **mission**.
2. Your script is a normal Perl file in `workspace/<room>/solve.pl`.
   Type `edit` to open it in VS Code (or Notepad), or open it yourself.
   The same folder has `TASK.txt`, `LESSON.txt` and the example data.
3. Type `run` to run your script on the example data and see its output.
4. Type `check` to test it against the hidden test cases. If something
   fails, the game shows the input, the expected output next to yours,
   and a plain-English explanation of any Perl error.

| Command | What it does |
|---|---|
| `lesson`, `task`, `look` | Re-read the lesson, the mission or the story |
| `edit` | Open your script in an editor |
| `run` / `run failed` | Run on the example data, or replay the last failed test |
| `check` | Test your script for real |
| `hint` | Show the next hint (each one costs 20 XP) |
| `solution` | Show the reference solution (the room is then worth only 20 XP) |
| `try CODE` | Run a quick snippet, e.g. `try say join "-", 1..5` |
| `codex` | Your Perl cheat sheet, one entry per solved room |
| `map`, `go N`, `next` | See the outpost map and move between rooms |
| `reset`, `reset script` | Restore the example data, or start your script over |
| `status`, `color off`, `help`, `quit` | Rank and XP, turn colours off, list commands, save and exit |

The first room of every sector is always open, so you can skip straight
to a topic you want.

## What you'll learn

| Sector | Topic | Rooms |
|---|---|---|
| 1. The Airlock | Perl fundamentals | print and quoting, scalars and STDIN, numbers and printf, conditionals, loops |
| 2. The Cargo Hold | Data structures | arrays, hashes and counting, split/join and CSV, subroutines, references and nested data |
| 3. The Signal Tower | Regex and text | matching, captures (syslog to CSV), `s///` and `tr///` (log redaction), access-log analysis, one-liners (`-n -p -l -a -i`) |
| 4. The Machine Room | System administration | file I/O, directory walking with File::Find, `/etc/passwd` audit, log rotation, `system`/backticks/exit codes |
| 5. The Launch Bay | DevOps automation | config templating with `%ENV`, INI drift detection with Getopt::Long, JSON manifest validation, a CI pipeline runner, an alerting engine |

Every solved room adds an entry to `workspace/CODEX.txt`, a cheat sheet
you can keep using after the game.

## Files

```
play.cmd            Windows launcher (finds Perl for you)
outpost.pl          the game
lib/Outpost/        engine: puzzle loader, sandboxed test runner, UI
puzzles/*.pz        one file per room: story, lesson, task, hints, tests
workspace/          YOUR scripts (created as you play)
.outpost/           save file and test sandboxes (safe to delete to restart)
```

The game is written in Perl too. Once you reach the Launch Bay you'll be
able to read all of it.

## Tips

- One-liners (room 15) are much easier in Git Bash than in PowerShell,
  because PowerShell handles quotes differently. The game runs your
  one-liners for you, so you can avoid that problem entirely.
- If the colours come out garbled in your terminal, type `color off`.
- To start the whole game over, delete the `.outpost` and `workspace`
  folders.
- Want to add your own rooms? Copy a `.pz` file and number it after the
  last room. `perl outpost.pl selftest` checks that every reference
  solution passes and every starter template fails.
