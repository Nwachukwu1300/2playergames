# Two-Player Games Platform

## Project Context and Product Brief

**Status:** Early concept / project definition\
**Document purpose:** Preserve the product vision, game ideas, features,
and technical direction so development can continue consistently across
future sessions.

------------------------------------------------------------------------

## 1. Project overview

Build an iphone mobile-first collection of games designed exclusively for
**exactly two players**.

The app should let two people play together in three ways:

1.  **Same-device offline:** Both players use one phone or tablet.
    Players take turns or share controls.
2.  **Local multiplayer:** Each player uses a separate device. The
    devices connect over a nearby local network, without requiring
    internet access.
3.  **Online multiplayer:** Players use separate devices and can play
    together over the internet from different locations.

The collection should include both:

-   **Classic games** people already know and can start playing
    immediately.
-   **Creative and less-common games** that give players something new
    to discover.

Both competitive and cooperative games are welcome. Some games should
have a clear winner and loser. Others should ask the two players to work
together against a puzzle, timer, environment, or shared challenge.

The central idea is simple:

> A collection of games made for two people, wherever they are and
> however they want to connect.

This is a project to build because it is enjoyable, technically
interesting, and useful. The immediate priority is to make a polished,
reliable product, rather than to over-optimise around market
positioning.

------------------------------------------------------------------------

## 2. Product principles

### 2.1 Exactly two players

Every game is designed for two human players. Do not add three- or
four-player modes as part of the core product.

A game may include computer-controlled practice or testing later, but
its main experience must be for two people.

### 2.2 Three play modes

All games should ultimately support all three play modes:

  -------------------------------------------------------------------------
  Mode                         Devices   Internet required? Description
  --------------- -------------------- -------------------- ---------------
  Same-device                      One                   No Both players
                                                            share one
                                                            screen or
                                                            device

  Local                            Two                   No Each player
  multiplayer                                               uses a separate
                                                            nearby device

  Online                           Two                  Yes Players connect
  multiplayer                                               over the
                                                            internet
  -------------------------------------------------------------------------

The target is feature parity across modes. Some interfaces will
naturally differ. For example, a same-device game may show both players'
controls on one screen, while local and online modes show each player
their own controls.

Do not advertise a game as supporting all three modes until each mode
has been implemented and tested.

### 2.3 Offline-first

Offline play is a core requirement, not a premium feature.

-   Same-device games must work without an internet connection.
-   Local multiplayer must work without an internet connection.
-   Online play can require internet access.
-   Players should be able to open the app and start a supported offline
    game without creating an account.
-   The app should make it clear which connection mode players are
    using.

### 2.4 Quick to start

The experience should minimise friction:

1.  Open the app.
2.  Select a game.
3.  Select how to play.
4.  Connect or choose the second player.
5.  Start playing.

For local play, aim for a simple room-code or QR-code joining flow.

### 2.5 Consistent quality

Games should feel like parts of one coherent product.

-   Consistent visual language and controls.
-   Clear instructions before the first match.
-   Responsive animations and feedback.
-   Reliable turn handling and match state.
-   Easy rematches.
-   No unnecessary menus or setup steps.

A smaller collection of polished games is better than a large collection
of unfinished ones.

------------------------------------------------------------------------

## 3. Game collection

The initial direction is to build approximately 15 games. The list below
is a working selection, not a fixed commitment. Each game should be
evaluated for fun, scope, originality, and feasibility across all three
play modes.

### 3.1 Classic games

These provide familiar experiences and make the app immediately useful.

  -----------------------------------------------------------------------
  Game              Core gameplay     Type              Implementation
                                                        notes
  ----------------- ----------------- ----------------- -----------------
  Tic Tac Toe       Take turns        Competitive,      Small, simple
                    placing X and O.  turn-based        first
                    Get three in a                      implementation
                    row.                                

  Connect 4         Drop discs into a Competitive,      Clear win
                    vertical grid.    turn-based        detection and
                    Connect four to                     animated drops
                    win.                                

  Chess             Standard chess    Competitive,      Use a tested
                    rules and         turn-based        chess-rules
                    checkmate.                          library

  Checkers /        Move pieces       Competitive,      Confirm the rules
  Draughts          diagonally and    turn-based        variant before
                    capture opponent                    implementation
                    pieces.                             

  Battleship        Place hidden      Competitive,      Keep each
                    ships and take    turn-based,       player's board
                    turns guessing    hidden            private in
                    coordinates.      information       separate-device
                                                        modes

  Dots and Boxes    Draw lines around Competitive,      Chain captures
                    a grid to claim   turn-based        and end-game
                    squares.                            scoring

  Pong              Two paddles hit a Competitive,      Shared controls
                    ball back and     real-time         on one device;
                    forth.                              independent
                                                        controls on two
                                                        devices

  Air Hockey        Hit a puck into   Competitive,      Physics,
                    the opponent's    real-time         collision
                    goal.                               handling, and
                                                        input
                                                        responsiveness

  Pool              Take turns        Competitive,      Physics and rules
                    potting balls     turn-based        make this a
                    under a defined                     larger game
                    ruleset.                            

  Rock Paper        Simultaneously    Competitive,      Add best-of-three
  Scissors          choose rock,      simultaneous      or best-of-five
                    paper, or                           
                    scissors.                           

  Hangman           One player        Competitive,      Use a curated
                    chooses a word;   turn-based        word list and
                    the other guesses                   allow custom
                    letters.                            words

  Memory Match      Players reveal    Competitive,      Keep card state
                    cards and collect turn-based        consistent and
                    matching pairs.                     prevent invalid
                                                        reveals
  -----------------------------------------------------------------------

### 3.2 Creative and less-common games

These are intended to give the collection its personality. Some are
original concepts to develop and refine.

#### 1. Light vs Shadow

**Type:** Competitive strategy / puzzle

Two players control light sources on opposite sides of a grid.

-   Players move or rotate mirrors.
-   Each player redirects a light beam through the board.
-   The objective is to hit the opponent's target.
-   Players can block, redirect, or interfere with incoming beams.

The experience should feel like a small game of strategic laser chess.

#### 2. Don't Wake the Monster

**Type:** Competitive, asymmetric stealth

One player controls a sleeping monster. The other tries to steal objects
from its room.

-   The thief moves around the room and collects objects.
-   Movement or interaction can create noise.
-   The monster uses sound clues to locate the thief.
-   The monster tries to catch the thief before enough objects are
    collected.
-   Players swap roles between rounds.

The game should create tension through limited information, sound, and
risk.

#### 3. Territory Wars

**Type:** Competitive strategy

Two players compete to control a shared grid.

-   Players place tiles to expand their territory.
-   Surrounding opponent tiles can allow them to be captured.
-   Special spaces or limited-use abilities may add strategic depth.
-   The player with the most territory after a set number of turns wins.

Keep the basic rules easy to understand. Add complexity through optional
variants.

#### 4. One Brain, Two Players

**Type:** Cooperative communication puzzle

The two players have different pieces of information and must
communicate to solve a puzzle.

-   Player A sees the puzzle or game environment.
-   Player B sees instructions, clues, or control information.
-   Neither player has everything needed to solve it alone.
-   They must communicate under a time limit.

The separate-device experience is particularly important for this
concept.

#### 5. Gravity Flip

**Type:** Competitive or cooperative arcade platformer

Players navigate a world where gravity can change.

-   Characters move across floors and ceilings.
-   Players flip gravity to avoid obstacles or reach targets.
-   Levels can be races or cooperative challenges.
-   Some levels require coordinated timing.

#### 6. The Impostor

**Type:** Competitive bluffing / deduction

Players receive secret information and try to identify who knows the
real answer.

Possible format:

-   One player receives a secret word.
-   The other receives a similar but different word, or no word.
-   Both answer prompts or give clues.
-   Players try to identify who has the different information.

The rules should be designed specifically for two players, rather than
copied from larger social-deduction games.

#### 7. Draw & Destroy

**Type:** Competitive physics / creative

Players draw objects that become part of a physics-based arena.

-   Each player gets a limited amount of ink.
-   Players draw ramps, barriers, shapes, or other permitted objects.
-   The objects enter the game world.
-   Players use the resulting physics to knock the opponent's character
    off a platform or reach a goal.

#### 8. Reaction Duel

**Type:** Competitive reflex / arcade

A quick reaction-time competition.

-   Both players wait for a random visual or audio signal.
-   The first valid response wins.
-   Early taps cause a penalty.
-   Later levels introduce patterns, distractions, and changing signals.

#### 9. The Auction

**Type:** Competitive strategy / bluffing

Players secretly bid on items using a limited budget.

-   Each player receives the same starting amount of currency.
-   Items have different point values or abilities.
-   Players submit bids without seeing the opponent's bid.
-   Bids are revealed simultaneously.
-   The highest bidder wins the item.
-   Some items may have hidden bonuses or special effects.

#### 10. Bomb Defusal

**Type:** Cooperative communication puzzle

One player sees a bomb. The other sees the instructions.

-   Player A sees wires, buttons, symbols, and a timer.
-   Player B sees the defusal manual.
-   The players must describe what they see and interpret the
    instructions.
-   They must complete the correct actions before time runs out.

The information split should make communication essential. Neither
player should be able to solve the puzzle alone.

### 3.3 Additional ideas for the future

These are ideas to retain, not commitments for the first release.

  -----------------------------------------------------------------------
  Game                                Concept
  ----------------------------------- -----------------------------------
  Invisible Maze                      One player navigates a maze while
                                      the other can see the map and gives
                                      directions.

  Reverse Racing                      Both players control one vehicle,
                                      but each controls a different
                                      function.

  Word Thief                          Players add letters in turns while
                                      trying not to complete a valid
                                      word.

  Perfect Balance                     Players manipulate opposite sides
                                      of a balancing platform.

  Fake Artist                         One player draws from a prompt
                                      while the other tries to identify
                                      it.

  Time Bomb                           Players complete quick challenges
                                      and pass a timer-based bomb between
                                      them.

  Kingdom Builder                     Players build a small kingdom while
                                      competing and disrupting each
                                      other's plans.

  Shape Wars                          Players create shapes to block,
                                      trap, or eliminate the opponent.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 4. Recommended initial development order

Build in stages. Do not attempt to implement all games at once.

### Stage 1: Establish the game framework

Start with games that are easy to implement and test.

1.  Tic Tac Toe
2.  Connect 4
3.  Dots and Boxes
4.  Rock Paper Scissors

These cover basic turn-based and simultaneous-input gameplay.

### Stage 2: Add strategy and hidden information

5.  Checkers
6.  Chess
7.  Battleship
8.  Territory Wars

These test more complex game rules, private information, and state
synchronisation.

### Stage 3: Add real-time arcade games

9.  Pong
10. Air Hockey
11. Reaction Duel

These introduce real-time input, timing, physics, and latency
considerations.

### Stage 4: Add distinctive experiences

12. Bomb Defusal
13. Light vs Shadow
14. The Auction
15. Don't Wake the Monster

These add cooperative, asymmetric, and less-common mechanics.

The order can change based on development constraints. The goal is to
validate the shared game and networking architecture before building the
more complex games.

------------------------------------------------------------------------

## 5. Multiplayer and technical direction

### 5.1 Shared game logic

The most important architectural principle is to keep game rules
separate from the connection method.

Each game should have a self-contained game engine that defines:

-   Initial game state.
-   Valid player actions.
-   Turn or phase rules.
-   State transitions.
-   Win, loss, draw, or completion conditions.
-   How the game state is represented and restored.

The same game engine should work whether the players share one device,
connect locally, or play online.

Avoid writing three separate versions of each game's rules.

### 5.2 Game state and actions

Represent a match as structured state.

A game action should describe what a player wants to do, rather than
sending arbitrary screen changes. The game engine validates the action
and produces the next state.

For turn-based games, this can be straightforward:

1.  Player submits an action.
2.  The game engine validates it.
3.  The engine updates the state.
4.  The updated state is shared with both players.
5.  Both devices render the same result.

For real-time games, use an appropriate input and state-update model. Do
not assume that a turn-based message system will be sufficient for
physics-heavy games.

### 5.3 Same-device mode

-   Run the game engine locally.
-   Keep both players' controls on the same device.
-   Support pass-and-play for turn-based games.
-   Use split controls or separate sides of the screen for suitable
    real-time games.
-   Do not require accounts or networking.

### 5.4 Local multiplayer mode

Each player uses a separate device on the same local network.

Desired joining experience:

1.  Player A creates a local room.
2.  The app displays a QR code and/or short room code.
3.  Player B joins the room.
4.  The devices establish a local connection.
5.  The host or agreed authority manages the match.
6.  Both devices exchange game actions and state updates.
7.  The match continues without an internet connection.

Investigate local discovery and transport options such as:

-   Local Wi-Fi network discovery.
-   QR codes containing connection information.
-   Bluetooth, if supported by the chosen platform and framework.
-   Direct local connections where the platform permits them.

Important: A QR code is a way to share connection information. It does
not itself create a network connection. Local discovery and connection
setup still need to be implemented.

Do not assume Bluetooth, Wi-Fi Direct, and ordinary local Wi-Fi behave
the same across iOS, Android, and web. Validate the chosen platform's
capabilities early.

### 5.5 Online multiplayer mode

Players connect from separate devices over the internet.

Expected flow:

1.  Player A creates an online room.
2.  The app generates a join code or invite link.
3.  Player B joins.
4.  Both players enter the match.
5.  Actions and state updates travel through an online service.
6.  The match handles disconnects and reconnections.

The online architecture should support:

-   Room creation and joining.
-   Player identity within a match.
-   Match state synchronisation.
-   Turn validation.
-   Reconnection after temporary network loss.
-   Match completion and result handling.
-   Basic protection against invalid or out-of-turn actions.

A server-authoritative model is worth considering for online competitive
games. For simple turn-based games, the architecture can be lighter, but
clients should not be trusted to declare their own wins or submit
invalid moves.

### 5.6 Connection abstraction

The game should not need to know whether it is running locally or
online.

Create a common multiplayer interface that supports operations such as:

-   Create a match.
-   Join a match.
-   Send an action.
-   Receive an opponent's action.
-   Receive state updates.
-   Handle player disconnection.
-   Reconnect to an existing match.
-   End a match.

Different transports can implement this interface:

-   Local in-process implementation for same-device play.
-   Local network implementation for nearby devices.
-   Online implementation for remote play.

The precise technologies should be selected after choosing the app
platform and validating cross-device connectivity.

### 5.7 Turn-based and real-time networking

Not all games have the same networking requirements.

**Turn-based games** such as chess, Connect 4, Battleship, and Dots and
Boxes can exchange discrete actions. They are relatively tolerant of
latency.

**Real-time games** such as Pong and Air Hockey need responsive input
and more frequent state updates. They require more careful handling of
latency, interpolation, prediction, and authoritative simulation.

**Cooperative asymmetric games** such as Bomb Defusal need each player
to receive the correct information and interface. The game should
deliberately control which information each player can see.

Do not force every game into an identical networking implementation if
the gameplay requires different approaches. Keep the shared connection
interface, but allow suitable transport and synchronisation strategies
underneath it.

------------------------------------------------------------------------

## 6. Product experience and interface

The app should be simple to navigate.

### Main screen

Show:

-   A clear collection of available games.
-   A Classics section.
-   A Creative or Unusual Games section.
-   Recently played games.
-   A clear way to choose the play mode.

### Game launch flow

For each game:

1.  Open the game page.
2.  See a short explanation and controls.
3.  Choose Same Device, Local, or Online.
4.  Connect the second player if needed.
5.  Start the match.

### During a match

Include:

-   Clear player labels.
-   Current scores or turn indicators.
-   Pause or leave options where appropriate.
-   Connection status in local and online modes.
-   A rematch option after completion.

### Match completion

Show:

-   Winner, draw, or cooperative success.
-   Final score or result.
-   Rematch.
-   Return to the game collection.
-   Option to choose another game.

For cooperative games, show the shared result rather than inventing a
winner and loser.

------------------------------------------------------------------------

## 7. Accounts and persistence

Do not make account creation a requirement for offline play.

A sensible progression:

**Initial version** - Guest play. - Local match history stored on the
device. - No account needed for same-device or local multiplayer.

**Later** - Optional accounts for online identity. - Friends and
invitations. - Cross-device statistics. - Persistent profiles. -
Head-to-head records. - Optional achievements.

Keep the offline experience useful even when a player never creates an
account.

------------------------------------------------------------------------

## 8. Features to consider after the core games work

These features are useful, but they should not delay the basic game
collection.

### Game Night

Let two players play a sequence of games against each other.

-   Select a collection of games.
-   Play each game in sequence.
-   Award points for wins.
-   Track the overall score.
-   Declare an overall winner at the end.

This can support both competitive and cooperative sessions.

### Head-to-head statistics

Track:

-   Total matches.
-   Wins, losses, and draws.
-   Favourite games.
-   Win streaks.
-   Results against a particular friend.

### Custom matches

Allow players to choose:

-   Match length.
-   Difficulty or rule variants.
-   Time limits.
-   Board sizes where appropriate.
-   Number of rounds.

### Rematches and invitations

Make it easy to replay the same game or invite the same opponent to
another one.

------------------------------------------------------------------------

## 9. Non-goals and things to avoid

To keep the project focused:

-   Do not add three- or four-player games to the core collection.
-   Do not require internet access for offline games.
-   Do not require registration before a local match.
-   Do not prioritise a huge game count over quality.
-   Do not build three separate game engines for the three play modes.
-   Do not claim local multiplayer works without internet until it has
    been tested with the devices disconnected from the internet.
-   Do not add chat, social feeds, or complex community features before
    the games work well.
-   Do not put essential offline functionality behind a subscription.
-   Do not let online matchmaking become a prerequisite for enjoying the
    app.

------------------------------------------------------------------------

## 10. Testing requirements

Test each game in all supported modes.

### Same-device tests

-   Both players can complete a match.
-   Invalid moves are rejected.
-   Turn order is correct.
-   The result is correct.
-   Restart and rematch work.
-   The game works in airplane mode.

### Local multiplayer tests

-   Two devices can discover or join a room.
-   The match works with internet access disabled.
-   Both devices show consistent state.
-   Invalid and duplicate actions are handled.
-   A temporary connection loss is handled gracefully.
-   A player can leave and the other receives a clear result.
-   The match does not silently switch to the internet.

### Online tests

-   Two remote devices can join the same room.
-   Both devices receive consistent state.
-   Invalid actions are rejected.
-   Temporary disconnects are handled.
-   Reconnection does not duplicate moves.
-   Match completion is recorded consistently.

### Game-specific tests

-   Every legal move works.
-   Illegal moves are rejected.
-   Win, loss, draw, and timeout conditions work.
-   Hidden information stays hidden from the other player.
-   Cooperative games correctly handle shared success and failure.
-   Real-time games remain responsive under realistic network
    conditions.

------------------------------------------------------------------------

## 11. Suggested milestones

### Milestone 1: Product foundation

-   Choose target platforms and development framework.
-   Define the visual system.
-   Build the game collection and game launch flow.
-   Define the shared game-state and action interfaces.

### Milestone 2: First playable games

-   Implement Tic Tac Toe.
-   Implement Connect 4.
-   Implement Dots and Boxes.
-   Support same-device offline play.
-   Add basic match results and rematches.

### Milestone 3: Local multiplayer proof of concept

-   Connect two physical devices over a local network.
-   Exchange game actions.
-   Keep both game states consistent.
-   Test with internet access disabled.
-   Add room creation and joining.

Do this early. Local connectivity across the intended platforms is one
of the most important technical risks to validate.

### Milestone 4: Online multiplayer

-   Add online rooms.
-   Add invitations or join codes.
-   Synchronise game actions.
-   Handle disconnects and reconnections.
-   Test across different networks.

### Milestone 5: Expand the collection

-   Add the remaining classic games.
-   Add the creative games.
-   Test each game across the three modes.
-   Improve the interface and animations.

### Milestone 6: Game Night and persistence

-   Add multi-game sessions.
-   Add match history.
-   Add head-to-head statistics.
-   Add optional accounts if needed.

------------------------------------------------------------------------

## 12. Decisions still to make

These decisions should be made before committing to a final
architecture.

1.  **Platforms:** Native iOS and Android, cross-platform mobile, or a
    web-first PWA?
2.  **Initial target:** Which devices must local multiplayer support
    first?
3.  **Local transport:** Which local networking methods are practical
    across the selected platforms?
4.  **Online infrastructure:** Which backend and real-time communication
    approach should be used?
5.  **Visual direction:** Minimal and clean, colourful arcade, or a
    mixture based on each game?
6.  **Monetisation:** Free project, ads, one-time purchase, or optional
    premium features?
7.  **Game rules:** Which regional variants should be supported for
    Chess, Checkers, Pool, and other games?

Do not make these decisions based on assumptions. Validate the platform
and networking constraints with a small working prototype.

------------------------------------------------------------------------

## 13. Definition of success

The first meaningful version is successful when:

-   A player can open the app and start a same-device game without an
    account or internet.
-   Two nearby players can connect separate devices and play without
    internet.
-   Two remote players can connect online and complete a match.
-   The same game rules work across all three modes.
-   The initial collection contains a mix of classic, creative,
    competitive, and cooperative games.
-   Players can finish a match, see the result, and immediately rematch
    or choose another game.
-   The experience feels consistent and reliable rather than like a
    collection of unrelated prototypes.

------------------------------------------------------------------------

## 14. Short project summary

A mobile-first collection of games built exclusively for two players. It
combines familiar classics such as Chess, Connect 4, Battleship, and
Pong with creative experiences such as Light vs Shadow, Bomb Defusal,
Territory Wars, and Don't Wake the Monster.

Every game should ultimately support same-device offline play, local
multiplayer across two nearby devices without internet, and online
multiplayer across separate devices.

The collection includes both competitive games, where players try to
beat each other, and cooperative games, where they work together to
solve a challenge.

The technical foundation should separate game rules from networking so
the same game logic can run across all three play modes. The product
should be quick to start, easy to understand, polished, and genuinely
enjoyable to play with another person.

**Core principle: Two players. Any game. Any connection.**
