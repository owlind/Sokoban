# Sokoban
## Olivia Lind

This repository will eventually contain a full stack webapp implementing
a simple sokoban game.  The backend will be quite simple, storing user
preferences, serving static assets, etc.  But I think there's a lot of
opportunity to create a neat, pleasant to play front end.  So that's
where I'm going to place my focus.

# Todo List

## Phase 1
- Download sample XSB data files
- Write XSB parser in javascript, output to game state object
- Make Grid, Map, etc. component that renders the game state.
  - Don't worry about making it pretty for now.
- Embed XSB files in frontend.
- Allow interaction with arrow keys, wasd, etc.
  - Make sure to include option to reset room

## Phase 2

- Create preferences for key controls, localStorage or persistent with session?
- Create light / dark mode
- Better tileset / rendering for walls, boulders, player, etc.
- Allow progression on level completion
- Main menu?
  - level select
  - preferences
  - new game
  - continue
  - ???
