package OutpostWeb;
#
# Loaded before outpost.pl when the game runs in the browser. It adapts the
# terminal game to the web page without changing the game itself:
#
#   * STDIN is tied to the page's terminal (main::js_readline), and each
#     read also tells the page which script the current room uses.
#   * Outpost::Runner::spawn runs scripts in a fresh interpreter via the
#     host (main::js_spawn) instead of fork/exec.
#   * `edit` (EDITOR=webedit) focuses the page's code editor.
#
use strict;
use warnings;
use JSON::PP ();
use OutpostProc ();

my $JSON = JSON::PP->new->ascii->canonical;

sub context {
    my %ctx;
    eval {
        my $p = main::current();
        %ctx = (room => $p->{num}, title => $p->{title}, id => $p->{id},
                script => main::player_file($p), mode => $p->{mode});
        1;
    };
    return $JSON->encode(\%ctx);
}

# Replace the two messages that talk about desktop editors. Done lazily on
# the first read, once outpost.pl has defined its subs.
my $patched;
sub web_texts {
    return if $patched++;
    no warnings 'redefine';
    *main::warn_if_unsaved = sub {
        my ($p, $script) = @_;
        my $disk = Outpost::Runner::read_file($script);
        return unless defined $disk && defined $p->{starter};
        my $starter = $p->{starter};
        s/\r\n?/\n/g for $disk, $starter;
        return unless $disk eq $starter;
        print Outpost::UI::render("DROM: Heads up -- `" . main::script_name($p) . "` is still the untouched starter. "
            . "Write your code in the editor on the right; it's saved every time you type a command.");
    };
}

package OutpostWeb::Stdin;
sub TIEHANDLE { bless {}, shift }
sub READLINE {
    OutpostWeb::web_texts();
    STDOUT->flush;
    my $line = main::js_readline(OutpostWeb::context());
    return wantarray ? (defined $line ? ($line) : ()) : $line;
}
sub EOF     { 0 }
sub CLOSE   { 1 }
sub BINMODE { 1 }
sub FILENO  { 0 }

package OutpostWeb;

sub install {
    no warnings qw(once redefine);
    tie *STDIN, 'OutpostWeb::Stdin';
    $ENV{EDITOR} = 'webedit';
    *CORE::GLOBAL::chmod = sub { my $mode = shift; scalar @_ };
    *CORE::GLOBAL::system = sub (@) {
        if (@_ >= 2 && $_[0] eq 'webedit') {
            main::js_edit($_[1]);
            print Outpost::UI::render("DROM: Your script is open in the editor on the right. "
                . "Edit it there, then type `run` or `check` -- I save it for you first.");
            return 0;
        }
        return OutpostProc::_system(@_);
    };

    require Outpost::Runner;
    *Outpost::Runner::spawn = sub {
        my (%o) = @_;
        my $req = {
            args    => $o{args},
            cwd     => $o{cwd},
            stdin   => $o{stdin} // '',
            env     => { %ENV, %{ $o{env} || {} } },
            timeout => $o{timeout} || 5,
        };
        return $JSON->decode(main::js_spawn($JSON->encode($req)));
    };
}

1;
