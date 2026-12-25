# Last Circuit

A wave-based action game where a robot fights off waves of rogue machines. Built with Phaser 3 and runs in the browser on both phones and computers.

## 🎮 Play the Game

Open `index.html` in any modern web browser. You need an internet connection because the Phaser library is loaded from a CDN.

## 🕹️ Controls

### Mobile
- Drag anywhere to move
- Tap DASH button to dash

### Desktop
- **Movement**: WASD or Arrow keys
- **Dash**: Space or Shift
- **Sound Toggle**: M

### Developer Mode
Add `#test` to the end of the URL to access test mode and jump to any boss.

## 📁 Project Structure

```
last-circuit/
├── index.html      # Main HTML page and menu styles
├── game.js         # Core game logic: player, enemies, shooting, waves, menus
├── bosses.js       # 10 boss enemies and their attack patterns
├── powers.js       # Power-ups obtained from defeating bosses
├── draw.js         # Rendering and visual effects
├── sound.js        # Sound effects system
└── save.js         # Save system for checkpoints and high scores
```

**Note**: Game feel parameters (speed, damage, etc.) are configurable at the top of `game.js`.

## 🛠️ Technologies

- **Game Engine**: Phaser 3
- **Language**: Vanilla JavaScript
- **Platform**: Browser-based (HTML5 Canvas)

## 🌐 Deploy Online

### Using itch.io

1. Go to [itch.io](https://itch.io) and create a new project
2. Set "Kind of project" to **HTML**
3. Zip the project files and upload
4. Check "This file will be played in the browser"
5. Enable the mobile-friendly option and fullscreen button
6. Save as draft, test it, then publish

### Using GitHub Pages

You can also host this game for free using GitHub Pages:

```bash
# Enable GitHub Pages in your repository settings
# Go to Settings > Pages > Source > Select 'main' branch
# Your game will be available at: https://abdrahmanyus.github.io/last-circuit/
```

## 📝 License

Feel free to use and modify this project.

## 👤 Author

**AbdRahmanYus**
- GitHub: [@AbdRahmanYus](https://github.com/AbdRahmanYus)
- Email: yabdrahmanyus@gmail.com
