Stage 0. Pick the stack and test local play

This stage takes about one to two weeks, and it comes first because it’s the biggest risk in the brief.

Pick the framework. I’d use React Native with Expo and TypeScript. The same game rules code can then run on the phone and on your online server without changes. Flutter also works.
Build a rough test app. Put two real phones, one iPhone and one Android, on the same WiFi or a phone hotspot. Turn mobile data off. Join with a QR code and send moves back and forth.
Expect to need native networking code. With Expo, that means a custom dev build, because Expo Go can’t run it.

Done when two phones swap moves with mobile data turned off.

Stage 1. Turn the moodboard into code
Set up the design tokens. That covers the colours, the Fredoka and Nunito fonts, the 3px ink outline, the lip, the gloss and the corner radii.
Build the shared components. That’s the button, player badge, turn banner, mode picker, rivalry card, connection status pill and the game logo as an SVG component.
Add the press feel. Buttons squash with a spring and give a light haptic buzz. Respect the phone’s Reduce Motion setting.


Done when a test screen shows every component in its normal, pressed and disabled states.

Stage 2. Build the game engine core
Write one interface that every game follows. It covers the starting state, valid moves, applying a move, the result, saving and loading, and what each player is allowed to see.
Build Tic Tac Toe on it first, with full tests.
Keep the engine pure code with no screen or network code inside. Same device, local and online play all use this one engine.

Done when the Tic Tac Toe tests pass with no UI at all.

Stage 3. App shell and same device play
Build the Home, game page, match and result screens from the moodboard.
Add pass and play, plus the split screen layout where Player 2’s controls are flipped upside down.
Ship Tic Tac Toe, Connect 4, Dots and Boxes and Rock Paper Scissors. Rock Paper Scissors needs hidden picks on a shared phone.
Save match history on the device. The rivalry card, streaks and “7 : 4” records in the designs depend on this, so it can’t wait.

Done when you can play all 4 games in airplane mode, rematch, and see the rivalry score update.

Stage 4. Local multiplayer
One phone hosts and acts as the referee. Joining works by QR code or by typing the room code.
Handle dropped connections, reconnecting and duplicate moves.
Show the “Local · no internet” status pill.

Done when all 4 games work across two phones with internet off, and a disconnect shows a clear message.

Stage 5. Online multiplayer
Choose the backend. That’s either a managed realtime service or your own game server. For competitive games, the server should check every move with the same engine code.
Add online rooms, invite links and player identity within a match.
Give every move an ID, so a reconnect never plays a move twice.

Done when two phones on different networks finish a match, and a mid match disconnect recovers.

Stage 6. Strategy and hidden information

Add Checkers, Chess (use a tested chess rules library), Battleship and Territory Wars. Battleship tests whether each player only ever receives their own board.

Stage 7. Real time games

Add Pong, Air Hockey and Reaction Duel. These need a fixed timestep physics loop, sending inputs rather than whole game states, and smoothing for lag. Test on poor networks, not just good WiFi.

Stage 8. The unusual games

Add Bomb Defusal, Light vs Shadow, The Auction and Don’t Wake the Monster. These need different screens for each player and cooperative win and lose results.

Stage 9. Game Night and stats

Add multi game sessions with an overall winner, full head to head stats and win streaks. Optional accounts come only if online play needs them.

Stage 10. Polish and launch
Add sound and finish the animations.
Run an accessibility pass for contrast, screen readers, large text and colour blind checks.
Store testing and submission moved out: see Stage 11, which needs no paid accounts.

Stage 11. Free distribution
No paid developer accounts and no app stores.
Android: an APK built free on EAS, shared from a GitHub release with a note on allowing installs from unknown sources. Everything works, including same WiFi play.
iPhone: the app as a web page hosted free on Vercel, added to the home screen. Same phone and online play work there; same WiFi play and the QR scanner are left out, since a browser has no raw sockets.
The game server only lets the hosted web app (and the phone apps) make rooms and open sockets.
