# 🐸 Herna Hopsálek

Česká herna pro děti: 89 her na tabletu, mobilu i počítači. Pexeso, počítání, angličtina, logické hry, závody, vlaky, 3D světy a další.

## Jak hrát

Celá herna je v jediném souboru `index.html`. Stáhněte ho a otevřete v prohlížeči (Chrome, Edge, Safari). Nic se neinstaluje.

- Hvězdičky a rekordy se ukládají jen v daném prohlížeči.
- Písma a knihovny pro některé 3D a fyzikální hry se načítají z internetu.
- Podmořská zahrada a Atlantida potřebují prohlížeč s WebGPU.

## Velké 3D hry

Rally šampionát, Hopsálkov, Čtyři království, Ozvěna, Stín katany a Dračí runa mají zdrojové kódy ve složce `src/hry`. Po úpravě je do `index.html` vloží:

```
npm i --no-save three@0.170.0 esbuild
node src/build.mjs
```

Používají knihovnu [three.js](https://github.com/mrdoob/three.js) (licence MIT).

## Převzaté hry

Sekce „Hry z GitHubu“ obsahuje upravené open-source hry pod licencí MIT. Autoři a plné znění licence jsou u každé hry pod tlačítkem „Licence“.

| Hra | Původní projekt |
| --- | --- |
| Malé město | https://github.com/yaoderek/littlecity.io |
| Řecký ostrov | https://github.com/boona13/mykonos-island-voxels |
| Pixelové hry | https://github.com/amirmushichge/pixel-plays |
| Clanker Racing | https://github.com/thingsbyfilip/clanker-racing |
| Chyť kočku | https://github.com/ganlvtech/phaser-catch-the-cat |
| Podmořská zahrada | https://github.com/Noniv/abyssal-garden |
| Atlantida | https://github.com/Noniv/atlantis |
| Průzračná voda | https://github.com/Aureliengmz/clearwater |
| Let oblaky | https://github.com/Aureliengmz/cloud-surfing |
