# The deploy timer

A systemd timer on `omarchy` deploys each Chalk release to Cloudflare. ADR 0111 says why it runs there.

It looks for a new release every five minutes. It reads the plan first and deploys it only if it is an ordinary app change. Then it checks that the site serves the new build.

## When it stops

An issue titled "Production deploy needs a person" opens and says which release stopped and why. Look at the log on `omarchy`:

```sh
journalctl --user -u arc-chalk-deploy --since today
```

If the release is **held**, its plan does more than change the app. Read the plan, then approve the release:

```sh
cd ~/.local/share/arc-chalk-deploy/release
~/platform/scripts/with-infisical.sh bun run cf:plan
bun ../tool/scripts/deploy/deploy-release.ts --approve v1.2.3
```

If it is **not live**, a step failed. The timer tries again once an hour. To try at once, delete `trouble` from `~/.local/share/arc-chalk-deploy/record.json` and run `systemctl --user start arc-chalk-deploy`.

## Look, pause and undo

```sh
systemctl --user list-timers arc-chalk-deploy.timer      # when it runs next
bun ../tool/scripts/deploy/deploy-release.ts --check     # what it would do now
systemctl --user stop arc-chalk-deploy.timer             # pause, for a deploy by hand
systemctl --user start arc-chalk-deploy.timer
```

To take a bad release back, revert it on `main`. The revert's own release then goes live. A revert needs the title `fix: ...` to cut one.

## Set it up on a machine

The machine needs Bun, `gh` signed in, and the Cloudflare and Infisical sign-ins that the root README's Cloudflare section names. Only one machine may run the timer.

```sh
mkdir -p ~/.local/share/arc-chalk-deploy ~/.config/systemd/user
git clone --filter=blob:none https://github.com/andysolomon/arc-chalk ~/.local/share/arc-chalk-deploy/tool
cd ~/.local/share/arc-chalk-deploy/tool
cp scripts/deploy/arc-chalk-deploy.* ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now arc-chalk-deploy.timer
loginctl enable-linger                                   # run while nobody is signed in
```

The script follows `main` by itself. After a change to the `.service` or `.timer` file, copy them again and reload.
