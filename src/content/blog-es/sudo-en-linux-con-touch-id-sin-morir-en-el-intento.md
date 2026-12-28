---
title: "sudo con Touch ID en un servidor Linux remoto"
description: "Autoriza sudo en un servidor Linux remoto con la huella de tu Mac, usando el agente SSH de 1Password, ForwardAgent y pam_rssh. Guía paso a paso."
date: 2026-05-01
tags: ["linux", "ssh", "tooling"]
translationKey: "sudo-touch-id"
featured: true
hero: "../../assets/blog/sudo-touch-id/0a0a3aa8-69a7-43f9-8dbb-df2ab9e4c8c5.png"
---

**TL;DR**: Con el agente SSH de 1Password, `ForwardAgent yes` en el Mac y `pam_rssh` en Linux puedes usar Touch ID para autenticarte en servidores remotos, incluyendo `sudo`.

---

Desde que cambié Windows por Linux en mi PC principal, me he dado cuenta de que, aunque es una estación de trabajo y juegos sorprendentemente capaz, cada vez la uso más como servidor que como ordenador al uso; me "conecto" a ella más de lo que me "siento" frente a ella.

De momento ya he conseguido migrar todo mi stack de IA Generativa ([ComfyUI](https://comfy.org/) y [vLLM](https://vllm.ai/)), desarrollo agéntico (<a href="https://claude.ai/referral/0Fxl62bNYQ" rel="sponsored">Claude Code</a>, mi enlace de referido) y desarrollo más tradicional a esta máquina, aunque tengo la sensación de que apenas he rascado la superficie de lo que es posible con esta configuración.

La experiencia ha sido tremendamente **gratificante** y **constructiva**. Me ha obligado a desempolvar conocimientos de _sysadmin_ de mis tiempos gestionando servidores _bare metal_ y VPS primigenios, aprender nuevas técnicas _DevOps_ y descubrir un montón de herramientas que hacen que trabajar en la terminal sea, en muchas ocasiones, hasta más eficiente que hacerlo con aplicaciones de escritorio.

Uno de los aspectos en los que más he puesto el foco es en **reducir la fricción** al interactuar con el servidor **sin sacrificar la seguridad**. Hasta hace unos años, esto se limitaba a sustituir la autenticación por contraseña con llaves públicas. Eso ayudaba, aunque no me libraba de escribir la contraseña de turno. La aparición de los gestores de contraseñas lo hicieron algo más llevadero, pero no fue hasta la llegada de la autenticación biométrica (**Touch ID**) cuando realmente empecé a ver la luz.

Una de las funciones que más me gusta de [mi gestor de contraseñas](https://1password.com/) es el agente SSH integrado, que simplifica enormemente el uso de pares de claves de forma segura. Hasta hoy solo lo usaba para autenticarme ante servidores SSH, pero hoy algo en mi cabeza hizo clic ([supongo que de tanto actualizar](https://imgur.com/gallery/pacman-syu-H7sK5nq)) y me pregunté:

> ¿podré usar el Touch ID de mi Mac para autenticarme como root en Linux? 

Se lo pregunté a Gemini y ¡resulta que sí! Así que nos pusimos manos a la obra y, con un poco de ayuda de Claude para resolver el último escollo, lo conseguimos. Como incluso con ayuda de IA no fue exactamente trivial, he decidido documentar el proceso para quien se encuentre en la misma situación.

## Objetivo

Que al hacer `ssh` a mi Linux box (Arch, btw) desde el Mac:

- Touch ID solicite confirmación en el Mac al conectar
- El agente quede **reenviado** al servidor remoto
- `sudo` en el servidor también use Touch ID (vía el agente reenviado)

## El stack completo

![Diagrama de flujo](../../assets/blog/sudo-touch-id/flow-diagram.png)

---

## 1. Habilitar el agente SSH en 1Password

![Ajustes de 1Password Agent](../../assets/blog/sudo-touch-id/1password-agent.png)

En **1Password → Preferencias → Desarrollador**, activar:

- ✅ *Usar el agente SSH*

El socket del agente queda en:

```
~/.1password/agent.sock
```

---

## 2. Configurar `~/.ssh/config` en el Mac

```sshconfig
Host *
  IdentityAgent ~/.1password/agent.sock
  ServerAliveInterval 30

Host linux
  HostName 192.168.1.42
  User javi
  ForwardAgent yes
```

El bloque `Host *` hace que todos los hosts usen el agente de 1Password por defecto. El `ForwardAgent yes` en el host específico es lo que habilita que el agente viaje al servidor remoto.

**Fíjate** en que `ForwardAgent yes` está solo en el bloque del host `linux` y no en el _catch-all_ (`*`). Esto es así porque no es recomendable reenviar tu agente SSH a cualquier servidor, ya que si éste está comprometido, podrían utilizar tus claves para hacerse pasar por tí.

**Ojo con ControlMaster:** si tienes `ControlMaster auto` en un bloque más general que también haga match con este host, el socket de control se crea con los settings del primer match. Asegúrate de que `ForwardAgent yes` también esté en ese bloque más general, o el forwarding nunca llegará a activarse (si esto último te ha sonado a [chino wenzhounés](https://es.wikipedia.org/wiki/Chino_wenzhoun%C3%A9s), puedes obviarlo).

---

## 3. Configurar el servidor Linux

### `/etc/ssh/sshd_config.d/99-custom.conf`

```
PasswordAuthentication no
KbdInteractiveAuthentication no
UsePAM yes
PrintMotd no
AllowAgentForwarding yes
StreamLocalBindUnlink yes
```

- `AllowAgentForwarding yes`: imprescindible para que el servidor acepte el agente reenviado
- `StreamLocalBindUnlink yes`: elimina sockets Unix obsoletos al reconectar; evita fallos si la sesión anterior no cerró limpiamente
- `PasswordAuthentication no` y `KbdInteractiveAuthentication no`: juntas impiden entrar por SSH con contraseña; si usas solo claves, es buena práctica de seguridad. Antes de aplicarlas, comprueba que puedes entrar con tu clave

`sshd` se queda con el primer valor que encuentra, así que otro fichero de `sshd_config.d` puede ganarle a este. Comprueba el resultado con `sudo sshd -T | grep -i passwordauthentication`, que tiene que decir `no`. Si dice `yes`, busca esa línea en los demás ficheros de `sshd_config.d` (en Ubuntu suele estar en `50-cloud-init.conf`) y cámbiala o quítala.

Cuando diga `no`, recarga el servicio con `sudo systemctl reload sshd` (`ssh` en Debian y Ubuntu). `sshd -T` lee los ficheros, no el servicio en marcha, así que hasta entonces sigue activa la configuración anterior.

### `/etc/pam.d/sudo`

Antes de tocar este fichero, abre otra sesión con `sudo -i` y no la cierres hasta comprobar que todo funciona. Si te equivocas aquí, te puedes quedar sin `sudo`.

```
#%PAM-1.0
auth      sufficient  pam_rssh.so
auth      include     system-auth
account   include     system-auth
session   include     system-auth
```

`pam_rssh` es lo que permite que PAM autentique usando el agente SSH reenviado. Con `sufficient`, si el agente responde correctamente, lo que en la práctica significa que Touch ID se confirma en el Mac, no se pide contraseña. Está disponible en el AUR:

```bash
paru -S pam_rssh
```

### `/etc/sudoers` (vía `visudo`)

```
Defaults env_keep += "SSH_AUTH_SOCK"
```

Por defecto `sudo` limpia las variables de entorno, así que `SSH_AUTH_SOCK` desaparecería antes de que `pam_rssh` pudiera leerla. Esta línea la preserva.

### Si usas Debian o Ubuntu

`pam_rssh` no está en los repositorios de Debian ni de Ubuntu, pero no hace falta compilarlo: el proyecto publica paquetes `.deb` en [su página de _releases_](https://github.com/z4yx/pam_rssh/releases). Elige el de tu versión y tu arquitectura (también los hay para arm64). Al escribir esto, la última publicada es la 1.2.4, con la etiqueta `v1.2.4-rc1`:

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

La configuración de `sshd` y la de `sudoers` son las mismas que en Arch. Cambia `/etc/pam.d/sudo`, por dos motivos: el módulo se llama `libpam_rssh.so` (con `lib` delante) y no existe `system-auth`. No copies mi fichero entero; deja el que tienes y añade solo la línea de `auth` al principio, antes de los `@include`:

```
#%PAM-1.0
auth      sufficient  libpam_rssh.so
```

Los pasos están probados en contenedores de Debian 13, Ubuntu 24.04 y Ubuntu 26.04, con un agente SSH normal en lugar del de 1Password. En Ubuntu 26.04 funciona tanto con el `sudo` de siempre como con `sudo-rs`.

### Opcional: saca las claves de tu _home_

Por defecto, `pam_rssh` acepta las claves de `~/.ssh/authorized_keys`, un fichero que tu usuario puede modificar. Eso significa que cualquier programa que se ejecute con tu usuario podría añadir su propia clave y conseguir `sudo` sin que te enteres. [El propio proyecto lo avisa](https://github.com/z4yx/pam_rssh#security-notice) y recomienda usar un fichero que solo pueda escribir root:

```bash
sudo mkdir -p /etc/security/sudo_keys
sudo cp ~/.ssh/authorized_keys /etc/security/sudo_keys/$USER.keys
sudo chown root:root /etc/security/sudo_keys/$USER.keys
sudo chmod 644 /etc/security/sudo_keys/$USER.keys
```

En `/etc/pam.d/sudo`, **sustituye** la línea de `pam_rssh` por esta. No dejes las dos, porque la anterior seguiría aceptando las claves de tu _home_:

```
auth      sufficient  libpam_rssh.so auth_key_file=/etc/security/sudo_keys/${user}.keys
```

Revisa el fichero copiado y deja solo las claves que quieras aceptar para `sudo`. En Arch, recuerda que el módulo es `pam_rssh.so`.

---

## 4. El error tonto

Después de configurar todo lo anterior, el _agent forwarding_ seguía sin funcionar. `$SSH_AUTH_SOCK` en el servidor apuntaba a `/run/user/1000/ssh-agent.socket` (un socket inexistente) en lugar del socket reenviado real.

Fui descartando causas una a una:

```bash
# ¿Hay algún servicio de systemd interfiriendo?
systemctl --user status ssh-agent.socket
# → disabled and dead ✓

# ¿Tiene la variable hardcodeada en el entorno de systemd?
systemctl --user show-environment | grep SSH
# → nada ✓

# ¿Está en la config del shell?
grep -r SSH_AUTH_SOCK ~/.zshrc ~/.zprofile ~/.zlogin ~/.zshenv
# → /home/javi/.zshenv: export SSH_AUTH_SOCK="$XDG_RUNTIME_DIR/ssh-agent.socket"
```

Ahí estaba. Una línea en `.zshenv` sobreescribía `SSH_AUTH_SOCK` **siempre**, incluso después de que SSH lo hubiera configurado correctamente. Como `.zshenv` se carga en todos los contextos de zsh (interactivo, no interactivo, login, no login), ganaba siempre y sin avisar.

![Infinite facepalm](../../assets/blog/sudo-touch-id/facepalm-react.gif)

La solución fue simplemente eliminar esa línea. La había añadido en algún momento para un agente systemd que ya no uso y se me había olvidado por completo. A ti probablemente no te pasará exactamente esto, pero si el forwarding no funciona, lo primero que deberías revisar es si algo en tu shell config está pisando esa variable.

---

## 5. Verificación

Después de reconectar:

```bash
echo $SSH_AUTH_SOCK
# /home/javi/.ssh/agent/s.uRkD2K0GuL.sshd.3m8Qqcp00S  ✓

ssh-add -l
# 256 SHA256:xxxx... javi@mac (ED25519)  ✓

sudo ls /root
# → Touch ID prompt en el Mac ✓
```

---

## 6. Errores frecuentes

Cuando algo falla, `sudo` se limita a pedirte la contraseña, sin decir por qué. El motivo está en el log. Olvida primero la autenticación anterior con `sudo -k`, para que `sudo` no reutilice la que tiene guardada, y mira qué ha pasado:

```bash
sudo -k && sudo true
sudo journalctl -t sudo -n 20
```

Estos son los mensajes que deja `pam_rssh` y lo que hay que revisar en cada caso:

| Mensaje en el log | Qué pasa |
|---|---|
| `SSH agent socket address not configured` | `sudo` no ve `SSH_AUTH_SOCK`. Si `echo $SSH_AUTH_SOCK` sale vacío, falla el reenvío: revisa `ForwardAgent` y `AllowAgentForwarding`. Si tiene valor, falta la línea `env_keep` en `sudoers` |
| `No such file or directory (os error 2)` | La variable apunta a un socket que ya no existe. Es mi error tonto de antes, y también puede pasar en una sesión de `tmux` abierta antes de reconectar |
| `None of these keys passed authentication` | El agente responde, pero no tiene ninguna de las claves autorizadas. Compara `ssh-add -L` con tu `authorized_keys` |
| `Failed to authenticate key 0: SSH-Agent reports failure` | La clave es correcta, pero el agente no ha firmado. Es lo que ocurre si rechazas la petición |
| `Failed to read` y la ruta de un fichero | El fichero de `auth_key_file` no existe o el nombre no coincide con tu usuario |
| `PAM unable to dlopen(pam_rssh.so)` | El nombre del módulo no es el de tu distribución: `pam_rssh.so` en Arch, `libpam_rssh.so` en Debian y Ubuntu |

Si el log no dice nada de `pam_rssh`, comprueba que su línea esté antes que las demás de `auth`. Si está al final, `sudo` te pedirá primero la contraseña.

Para ver cada paso, añade `debug` al final de la línea en `/etc/pam.d/sudo` y quítalo cuando termines.

---

## 7. `pam_rssh` o `pam_ssh_agent_auth`

`pam_ssh_agent_auth` es el módulo veterano para hacer esto mismo, y seguramente te lo encuentres en otras guías. Los dos funcionan en Debian 13, Ubuntu 24.04 y Ubuntu 26.04 con claves Ed25519, ECDSA y RSA. Estas son las diferencias:

- **Instalación en Debian y Ubuntu**: `pam_ssh_agent_auth` está en `apt`; `pam_rssh` se instala con el `.deb` de GitHub.
- **Mantenimiento**: `pam_rssh` ha publicado versión en diciembre de 2026. La última de `pam_ssh_agent_auth` es de [julio de 2020](https://github.com/jbeverly/pam_ssh_agent_auth/releases).
- **Llaves de seguridad FIDO2** (`ed25519-sk`): `pam_rssh` las admite. En `pam_ssh_agent_auth` hay [una petición abierta desde 2020](https://github.com/jbeverly/pam_ssh_agent_auth/issues/23).
- **Claves autorizadas**: `pam_rssh` lee por defecto tu `~/.ssh/authorized_keys`. A `pam_ssh_agent_auth` le indicas el fichero con `file=` y, si es de tu usuario, lo rechaza salvo que lo permitas expresamente.

Si prefieres `pam_ssh_agent_auth`, instálalo y pon esta línea en `/etc/pam.d/sudo` en lugar de la de `pam_rssh`:

```bash
sudo apt install libpam-ssh-agent-auth
```

```
auth      sufficient  pam_ssh_agent_auth.so file=/etc/security/authorized_keys
```

El fichero tiene que ser de root. Si apuntas a `~/.ssh/authorized_keys`, verás `Authentication refused: bad ownership or modes` en el log. La línea `env_keep` de `sudoers` también hace falta.

Yo me quedo con `pam_rssh`, porque sigue recibiendo versiones y admite llaves FIDO2. Si administras servidores Debian y prefieres que todo venga de `apt`, `pam_ssh_agent_auth` también te vale.

---

## Resumen de archivos modificados

| Archivo | Qué hace |
|---|---|
| Mac: `~/.ssh/config` | Apunta al socket de 1Password, habilita ForwardAgent |
| Linux: `sshd_config.d/` | Habilita AllowAgentForwarding |
| Linux: `/etc/pam.d/sudo` | Usa pam_rssh para autenticar con el agente |
| Linux: `/etc/sudoers` | Preserva SSH_AUTH_SOCK al invocar sudo |
| Linux: `~/.zshenv` | **Eliminar** cualquier export de SSH_AUTH_SOCK |

---

## Conclusión

El proceso en sí no es especialmente complicado, pero tiene bastantes puntos donde puede romperse en silencio. La configuración puede ser correcta al cien por cien y aun así no funcionar por algo completamente ajeno a ella, como una variable de entorno sobreescrita en el shell. Eso es lo que hace que este tipo de debugging sea tan frustrante y también tan satisfactorio cuando finalmente encaja.

Si lo estás configurando y no consigues que funcione, empieza por lo básico: comprueba que `$SSH_AUTH_SOCK` en el servidor apunta a algo real y que ningún archivo de configuración del shell lo está pisando. A partir de ahí, el resto suele ser mucho más directo.

Y si llegas al punto en que Touch ID en el Mac desbloquea un `sudo` en tu servidor Linux, reconoce un momento el logro **porque mola bastante**.
