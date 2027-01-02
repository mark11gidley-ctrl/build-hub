# Build hub

Games, apps and small tools you can open in the browser or download. All free, no account needed.

**[Open Build hub](https://mark11gidley-ctrl.github.io/build-hub/)** or **[browse the Idea board](https://mark11gidley-ctrl.github.io/build-hub/ideas/)**

![The Build hub page, with a KAGEBURST fight as its big picture and search and filter buttons under it](docs/images/build-hub.jpg)

## What's here

- **Games:** an anime arena fighter, a building demolition game, a lock picking trainer, a soft-body crash sim, ship sinking in 2D and 3D, a falling-sand world and gore ragdoll sandboxes.
- **Apps:** CODE RUNNER runs Python, JavaScript and HTML in the page. Gridward checks suspicious links and messages and teaches security. Smashcut cuts gameplay clips into trailers.
- **Learning:** train a tiny neural net and watch it learn, breed creatures that learn to walk, or breed a family from real human genome data.
- **Downloads:** Android apps, Windows apps, offline copies of the ship sims and seven skill files for Claude.
- **Idea board:** over 300 things that could get built next. Read them, save the ones you like, or share one.

| Idea board | Neon dust |
| --- | --- |
| ![The Idea board with job 47, Driver AI, open and its Share and Save buttons showing](docs/images/idea-board.png) | ![A Neon dust world with people running over hills beside a house, and the row of elements to paint with](docs/images/neon-dust.png) |

## Good to know

- The 3D games need a browser with 3D graphics (WebGL) working. Crashworks is for PC only.
- Android apps come as an APK inside a zip. Extract it, then tap the APK. Your phone asks before it installs an app from outside the Play Store.
- Civilization in a Box, Homegrown LM, Model Arena and Notification Fixer haven't been tried on a real Windows PC yet.
- CODE RUNNER's AI helper is off here, and Gridward's PC tools need a Windows version that isn't on the site yet.

## Run your own copy

You need Git and Python 3. The download is about 100 MB.

```
git clone https://github.com/mark11gidley-ctrl/build-hub.git
cd build-hub
python -m http.server 8000
```

Open http://localhost:8000 and you should see the page in the picture above. On Mac or Linux the command may be `python3`. Opening `index.html` straight from the folder won't work, because the page has to load its list from a server.

## Change it

The hub and the board have no build step. Edit a file and reload.

- `builds.json` is the list behind the Build hub page: names, notes, links and downloads.
- `ideas/ideas.json` is the list behind the Idea board.
- Each game or app has its own folder, and `files/` holds the downloads.
