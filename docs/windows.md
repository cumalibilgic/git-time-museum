# Windows notes

The project is developed on Windows 11 and has no platform specific steps.
Commands are for PowerShell.

## Install

1. Install Node.js 22.12 or newer from <https://nodejs.org> and Git from
   <https://git-scm.com>.
2. Open a **new** terminal and check that `node --version` and `git --version`
   answer.
3. Clone the project, then run `npm ci` and `npm start`.

## Allow a folder

```powershell
npm start -- --allow "C:\Users\me\code"
```

Always quote paths. Leave out a backslash at the end: in `"C:\code\"` it would
escape the quote.

Older versions of npm lose the options after `--` in PowerShell. If the server
says that no local directory is allowed, start it directly:

```powershell
node backend/dist/main.js --allow "C:\Users\me\code"
```

Several folders can be given with `--allow` more than once, or with a variable:

```powershell
$env:GTM_ALLOWED_ROOTS = '["C:/Users/me/code", "D:/projects"]'
npm start
```

## Common problems

| Message | Solution |
| --- | --- |
| `npm.ps1 cannot be loaded because running scripts is disabled` | Use `npm.cmd` instead of `npm`, or the Command Prompt. |
| `Git is not installed or not on the PATH.` | Install Git and open a new terminal. |
| `Port 4310 is already in use.` | The museum or another program uses it. Add `--port 4320`. |
| A repository is refused because of its owner | Git only reads repositories that belong to you. See `git help config`, `safe.directory`. |
| The museum opens as a list | The browser has no WebGL 2. Check `chrome://gpu` and the graphics driver. |

## Repositories in WSL

Run the server inside WSL and open the shown address in the Windows browser.
Reading `\\wsl$` paths from Windows is slow, and Git may refuse them.
