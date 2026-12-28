---
title: "Touch ID for sudo on a remote Linux server"
description: "Approve sudo on a remote Linux server with your Mac's fingerprint reader, using 1Password's SSH agent, agent forwarding and pam_rssh. Step-by-step setup."
date: 2026-05-01
tags: ["linux", "ssh", "tooling"]
translationKey: "sudo-touch-id"
featured: true
hero: "../../assets/blog/sudo-touch-id/0a0a3aa8-69a7-43f9-8dbb-df2ab9e4c8c5.png"
---

**TL;DR**: With 1Password's SSH agent, `ForwardAgent yes` on the Mac, and `pam_rssh` on Linux, you can use Touch ID to authenticate on remote servers — including `sudo`.

---

Since I switched from Windows to Linux on my main PC, I've come to realise that while it's a surprisingly capable workstation and gaming machine, I increasingly use it more as a server than as a traditional desktop. I "connect" to it more often than I "sit" in front of it.

So far I've managed to migrate my entire Generative AI stack ([ComfyUI](https://comfy.org/) and [vLLM](https://vllm.ai/)), agentic development (<a href="https://claude.ai/referral/0Fxl62bNYQ" rel="sponsored">Claude Code</a>, my referral link) and more traditional development to this machine, though I get the feeling I've barely scratched the surface of what's possible with this setup.

The experience has been tremendously **rewarding** and **educational**. It's forced me to dust off sysadmin knowledge from my days managing bare metal servers and VPS, learn new DevOps techniques, and discover a whole range of tools that make working in the terminal, in many cases, even more efficient than desktop applications.

One area where I've focused a lot is **reducing friction** when interacting with the server **without sacrificing security**. Until a few years ago this was limited to replacing password authentication with public keys. That helped, though it didn't spare me from typing passphrases. Password managers made it a bit more manageable, but it wasn't until biometric authentication (**Touch ID**) arrived that I really started to see the light.

One of the features I love most about [my password manager](https://1password.com/) is the built-in SSH agent, which enormously simplifies the secure use of key pairs. Until today I was only using it to authenticate with SSH servers, but something clicked in my head ([I blame constant updates](https://imgur.com/gallery/pacman-syu-H7sK5nq)) and I wondered:

> Can I use my Mac's Touch ID to authenticate as root on Linux?

I asked Gemini and it turns out: yes! So we got to work, and with a bit of Claude's help to clear the final hurdle, we pulled it off. Since even with AI assistance it wasn't entirely trivial, I've decided to document the process for anyone in the same situation.

## Goal

When `ssh`-ing into my Linux box (Arch, btw) from the Mac:

- Touch ID prompts for confirmation on the Mac when connecting
- The agent is **forwarded** to the remote server
- `sudo` on the server also uses Touch ID (via the forwarded agent)

## The complete stack

![Flow diagram](../../assets/blog/sudo-touch-id/flow-diagram.png)

---

## 1. Enable the SSH agent in 1Password

![1Password Agent settings](../../assets/blog/sudo-touch-id/1password-agent.png)

In **1Password → Preferences → Developer**, enable:

- ✅ *Use the SSH agent*

The agent socket lives at:

```
~/.1password/agent.sock
```

---

## 2. Configure `~/.ssh/config` on the Mac

```sshconfig
Host *
  IdentityAgent ~/.1password/agent.sock
  ServerAliveInterval 30

Host linux
  HostName 192.168.1.42
  User javi
  ForwardAgent yes
```

The `Host *` block makes all hosts use the 1Password agent by default. `ForwardAgent yes` on the specific host is what allows the agent to travel to the remote server.

**Note** that `ForwardAgent yes` is only in the `linux` host block, not in the catch-all (`*`). This is intentional — forwarding your agent to any server is not recommended, as a compromised server could use your keys to impersonate you.

**Watch out for ControlMaster:** if you have `ControlMaster auto` in a more general block that also matches this host, the control socket is created with the settings from the first match. Make sure `ForwardAgent yes` is also in that more general block, or forwarding will never activate (if that last sentence was gibberish to you, you can ignore it).

---

## 3. Configure the Linux server

### `/etc/ssh/sshd_config.d/99-custom.conf`

```
PasswordAuthentication no
KbdInteractiveAuthentication no
UsePAM yes
PrintMotd no
AllowAgentForwarding yes
StreamLocalBindUnlink yes
```

- `AllowAgentForwarding yes`: essential for the server to accept the forwarded agent
- `StreamLocalBindUnlink yes`: removes stale Unix sockets on reconnect; prevents failures when a previous session didn't close cleanly
- `PasswordAuthentication no` and `KbdInteractiveAuthentication no`: together they stop anyone logging in over SSH with a password; if you're using keys only, this is good security practice. Before applying them, check that you can log in with your key

`sshd` keeps the first value it finds, so another file in `sshd_config.d` can override this one. Check the result with `sudo sshd -T | grep -i passwordauthentication`, which should say `no`. If it says `yes`, look for that line in the other files in `sshd_config.d` (on Ubuntu it's often in `50-cloud-init.conf`) and change or remove it.

Once it says `no`, reload the service with `sudo systemctl reload sshd` (`ssh` on Debian and Ubuntu). `sshd -T` reads the files, not the running service, so the old settings stay active until you do.

### `/etc/pam.d/sudo`

Before touching this file, open a second session with `sudo -i` and keep it open until you've checked that everything works. A mistake here can leave you without `sudo`.

```
#%PAM-1.0
auth      sufficient  pam_rssh.so
auth      include     system-auth
account   include     system-auth
session   include     system-auth
```

`pam_rssh` is what allows PAM to authenticate using the forwarded SSH agent. With `sufficient`, if the agent responds correctly — meaning Touch ID is confirmed on the Mac — no password is requested. It's available in the AUR:

```bash
paru -S pam_rssh
```

### `/etc/sudoers` (via `visudo`)

```
Defaults env_keep += "SSH_AUTH_SOCK"
```

By default `sudo` strips environment variables, so `SSH_AUTH_SOCK` would disappear before `pam_rssh` could read it. This line preserves it.

### If you're on Debian or Ubuntu

`pam_rssh` isn't in the Debian or Ubuntu repositories, but you don't need to compile it: the project publishes `.deb` packages on [its releases page](https://github.com/z4yx/pam_rssh/releases). Pick the one for your version and architecture (there are arm64 builds too). At the time of writing, the latest release is 1.2.4, tagged `v1.2.4-rc1`:

```bash
# Debian 13 (amd64)
wget https://github.com/z4yx/pam_rssh/releases/download/v1.2.4-rc1/debian-trixie-amd64-pam-rssh_1.2.4-1_amd64.deb
sudo apt install ./debian-trixie-amd64-pam-rssh_1.2.4-1_amd64.deb

# Ubuntu 24.04 (amd64)
wget https://github.com/z4yx/pam_rssh/releases/download/v1.2.4-rc1/ubuntu-24.04-pam-rssh_1.2.4-1_amd64.deb
sudo apt install ./ubuntu-24.04-pam-rssh_1.2.4-1_amd64.deb

# Ubuntu 26.04 (amd64)
wget https://github.com/z4yx/pam_rssh/releases/download/v1.2.4-rc1/ubuntu-26.04-pam-rssh_1.2.4-1_amd64.deb
sudo apt install ./ubuntu-26.04-pam-rssh_1.2.4-1_amd64.deb
```

The `sshd` and `sudoers` settings are the same as on Arch. `/etc/pam.d/sudo` is different, for two reasons: the module is called `libpam_rssh.so` (with `lib` in front) and there is no `system-auth`. Don't copy my whole file; keep the one you have and add just the `auth` line at the top, before the `@include` lines:

```
#%PAM-1.0
auth      sufficient  libpam_rssh.so
```

These steps were tested in Debian 13, Ubuntu 24.04 and Ubuntu 26.04 containers, with a regular SSH agent instead of 1Password's. On Ubuntu 26.04 they work with both the traditional `sudo` and `sudo-rs`.

### Optional: move the keys out of your home

By default, `pam_rssh` accepts the keys in `~/.ssh/authorized_keys`, a file your user can modify. That means any program running as your user could add its own key and get `sudo` without you noticing. [The project itself warns about this](https://github.com/z4yx/pam_rssh#security-notice) and recommends a file that only root can write to:

```bash
sudo mkdir -p /etc/security/sudo_keys
sudo cp ~/.ssh/authorized_keys /etc/security/sudo_keys/$USER.keys
sudo chown root:root /etc/security/sudo_keys/$USER.keys
sudo chmod 644 /etc/security/sudo_keys/$USER.keys
```

In `/etc/pam.d/sudo`, **replace** the `pam_rssh` line with this one. Don't keep both, because the old one would still accept the keys in your home:

```
auth      sufficient  libpam_rssh.so auth_key_file=/etc/security/sudo_keys/${user}.keys
```

Check the copied file and keep only the keys you want to accept for `sudo`. On Arch, remember that the module is `pam_rssh.so`.

---

## 4. The stupid mistake

After configuring everything above, agent forwarding still wasn't working. `$SSH_AUTH_SOCK` on the server was pointing to `/run/user/1000/ssh-agent.socket` (a non-existent socket) instead of the actual forwarded socket.

I ruled out causes one by one:

```bash
# Is any systemd service interfering?
systemctl --user status ssh-agent.socket
# → disabled and dead ✓

# Is the variable hardcoded in the systemd environment?
systemctl --user show-environment | grep SSH
# → nothing ✓

# Is it in the shell config?
grep -r SSH_AUTH_SOCK ~/.zshrc ~/.zprofile ~/.zlogin ~/.zshenv
# → /home/javi/.zshenv: export SSH_AUTH_SOCK="$XDG_RUNTIME_DIR/ssh-agent.socket"
```

There it was. A line in `.zshenv` was overwriting `SSH_AUTH_SOCK` **every time**, even after SSH had set it correctly. Since `.zshenv` is sourced in all zsh contexts (interactive, non-interactive, login, non-login), it always won — silently.

![Infinite facepalm](../../assets/blog/sudo-touch-id/facepalm-react.gif)

The fix was simply removing that line. I had added it at some point for a systemd agent I no longer use and completely forgotten about it. You probably won't hit exactly this issue, but if forwarding isn't working, the first thing you should check is whether something in your shell config is overwriting that variable.

---

## 5. Verification

After reconnecting:

```bash
echo $SSH_AUTH_SOCK
# /home/javi/.ssh/agent/s.uRkD2K0GuL.sshd.3m8Qqcp00S  ✓

ssh-add -l
# 256 SHA256:xxxx... javi@mac (ED25519)  ✓

sudo ls /root
# → Touch ID prompt on the Mac ✓
```

---

## 6. Common errors

When something fails, `sudo` just asks for your password without saying why. The reason is in the log. First clear the previous authentication with `sudo -k`, so that `sudo` doesn't reuse the one it has cached, and then see what happened:

```bash
sudo -k && sudo true
sudo journalctl -t sudo -n 20
```

These are the messages `pam_rssh` leaves and what to check for each one:

| Log message | What's going on |
|---|---|
| `SSH agent socket address not configured` | `sudo` can't see `SSH_AUTH_SOCK`. If `echo $SSH_AUTH_SOCK` is empty, forwarding is failing: check `ForwardAgent` and `AllowAgentForwarding`. If it has a value, the `env_keep` line is missing from `sudoers` |
| `No such file or directory (os error 2)` | The variable points to a socket that no longer exists. That was my stupid mistake above, and it can also happen in a `tmux` session opened before you reconnected |
| `None of these keys passed authentication` | The agent responds, but has none of the authorised keys. Compare `ssh-add -L` with your `authorized_keys` |
| `Failed to authenticate key 0: SSH-Agent reports failure` | The key is right, but the agent didn't sign. This is what happens if you reject the request |
| `Failed to read` and a file path | The `auth_key_file` file doesn't exist or its name doesn't match your user |
| `PAM unable to dlopen(pam_rssh.so)` | The module name isn't the one your distribution uses: `pam_rssh.so` on Arch, `libpam_rssh.so` on Debian and Ubuntu |

If the log says nothing about `pam_rssh`, check that its line comes before the other `auth` lines. If it's at the end, `sudo` will ask for your password first.

To see every step, add `debug` to the end of the line in `/etc/pam.d/sudo`, and remove it when you're done.

---

## 7. `pam_rssh` or `pam_ssh_agent_auth`

`pam_ssh_agent_auth` is the veteran module for doing the same thing, and you'll probably come across it in other guides. Both work on Debian 13, Ubuntu 24.04 and Ubuntu 26.04 with Ed25519, ECDSA and RSA keys. These are the differences:

- **Installing on Debian and Ubuntu**: `pam_ssh_agent_auth` is in `apt`; `pam_rssh` is installed from the `.deb` on GitHub.
- **Maintenance**: `pam_rssh` had a release in December 2026. The latest one for `pam_ssh_agent_auth` is from [July 2020](https://github.com/jbeverly/pam_ssh_agent_auth/releases).
- **FIDO2 security keys** (`ed25519-sk`): `pam_rssh` supports them. For `pam_ssh_agent_auth` there's [a request open since 2020](https://github.com/jbeverly/pam_ssh_agent_auth/issues/23).
- **Authorised keys**: `pam_rssh` reads your `~/.ssh/authorized_keys` by default. With `pam_ssh_agent_auth` you set the file with `file=` and, if it belongs to your user, it rejects it unless you explicitly allow it.

If you prefer `pam_ssh_agent_auth`, install it and put this line in `/etc/pam.d/sudo` instead of the `pam_rssh` one:

```bash
sudo apt install libpam-ssh-agent-auth
```

```
auth      sufficient  pam_ssh_agent_auth.so file=/etc/security/authorized_keys
```

The file has to belong to root. If you point it at `~/.ssh/authorized_keys`, you'll see `Authentication refused: bad ownership or modes` in the log. You still need the `env_keep` line in `sudoers`.

I'm sticking with `pam_rssh`, because it still gets releases and supports FIDO2 keys. If you manage Debian servers and would rather get everything from `apt`, `pam_ssh_agent_auth` will do the job too.

---

## Summary of modified files

| File | What it does |
|---|---|
| Mac: `~/.ssh/config` | Points to 1Password socket, enables ForwardAgent |
| Linux: `sshd_config.d/` | Enables AllowAgentForwarding |
| Linux: `/etc/pam.d/sudo` | Uses pam_rssh to authenticate with the agent |
| Linux: `/etc/sudoers` | Preserves SSH_AUTH_SOCK when invoking sudo |
| Linux: `~/.zshenv` | **Remove** any SSH_AUTH_SOCK export |

---

## Conclusion

The process itself isn't especially complex, but it has plenty of points where it can fail silently. The configuration can be one hundred percent correct and still not work because of something completely unrelated — like an environment variable being overwritten in the shell. That's what makes this kind of debugging so frustrating, and so satisfying when it finally clicks into place.

If you're setting this up and can't get it working, start with the basics: check that `$SSH_AUTH_SOCK` on the server points to something real and that no shell config file is overwriting it. From there, the rest is usually much more straightforward.

And if you reach the point where Touch ID on your Mac unlocks a `sudo` on your Linux server, take a moment to appreciate the achievement — **because it's genuinely cool**.
