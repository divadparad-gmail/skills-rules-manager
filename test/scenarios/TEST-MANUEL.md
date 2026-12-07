# Test manuel du banc d'essai

Ce document décrit le test manuel du banc d'essai dans l'hôte de développement de VS Code : déploiement, sauvegarde des vrais fichiers, avertissements, fixture modifiée, restauration à l'identique, scripts npm et arguments invalides. Il a été établi le **2026-10-23**, lors du lot L2b. La partie 9, ajoutée le **2026-11-03** à la fin du chantier « Antigravity IDE 2.6.0 », vérifie le profil Antigravity (pastille, badge glob, seconde jauge) pendant que le banc est déployé. La partie 10, ajoutée le **2026-12-06** avec le lot de sécurité « âme Antigravity », vérifie le bouton « + Global » d'une âme du catalogue dans une instance isolée, sans toucher au vrai profil ; elle se joue seule, sans le banc. Le fonctionnement du banc d'essai est décrit dans le [README.md](README.md).

Chaque partie donne les commandes exactes, une par bloc de code, et le résultat attendu de chacune. Les commandes se lancent dans **PowerShell 7**, depuis la racine du dépôt, et dans **le même terminal du début à la fin** : plusieurs variables (`$utf8`, `$avant`, `$datesAvant`, `$h02`, `$code`, `$profilHote`) servent d'une partie à l'autre. La partie 10 fait exception : elle se joue avec toutes les fenêtres de VS Code fermées, dans deux onglets PowerShell 7 de Windows Terminal (onglets A et B), décrits dans la partie.

## Tableau récapitulatif

| Partie | Objet | Où |
|---|---|---|
| 0 | Prérequis | Terminal |
| 1 | Ouvrir l'hôte de développement dans une instance séparée | Terminal, puis hôte |
| 2 | Faux « vrais » fichiers, puis déploiement par « ⚡ Tous » | Terminal, puis hôte |
| 3 | Sauvegarde, refus du script sur un banc actif, avertissement au démarrage | Terminal, puis hôte |
| 4 | Fixture modifiée : la fenêtre « Écraser et restaurer », puis « Cancel » | Terminal, puis hôte |
| 5 | Restauration à l'identique | Hôte, puis terminal |
| 6 | Même cycle par les scripts npm | Terminal, puis hôte |
| 7 | Arguments invalides | Terminal |
| 8 | Nettoyage | Terminal, puis hôte |
| 9 | Profil Antigravity : pastille, badge glob et seconde jauge selon le profil (à faire entre les parties 2 et 3) | Hôte |
| 10 | « + Global » sur l'âme : relecture, Cancel, Installer, .bak (partie autonome, sans le banc) | Onglets A et B, puis VS Code de test isolé |

**Où lancer quoi.** Le « terminal » est celui de la fenêtre principale de VS Code, ouverte sur le dépôt. L'« hôte » est la fenêtre « [Extension Development Host] » ouverte à la partie 1. Ne cliquez jamais sur un bouton de l'extension dans la fenêtre principale (voir les « Pièges connus »).

---

## 0 — Prérequis

**Ce qu'on vérifie.** Le poste a Windows et PowerShell 7, le dépôt est propre, et aucun banc d'essai ni aucun faux fichier n'est en place.

```powershell
$PSVersionTable.PSVersion
```

Attendu : `Major` vaut 7. L'encodage `utf8NoBOM`, utilisé à la partie 4, n'existe pas dans Windows PowerShell 5.1.

```powershell
git status --short
```

Attendu : aucune ligne.

```powershell
Test-Path .banc-essai-sauvegarde, .scenario-manifest.json, CLAUDE.md, .mcp.json
```

Attendu : `False` quatre fois.

```powershell
npm run bundle
```

Attendu : `[esbuild] construction terminée.`

## 1 — Ouvrir l'hôte de développement

**Ce qu'on vérifie.** L'extension du dépôt se charge dans une instance séparée de VS Code, sans toucher à la version installée. Une instance séparée est nécessaire, car une même instance de VS Code n'ouvre pas deux fois le même dossier : si le dépôt y est déjà ouvert, la fenêtre de développement n'apparaît pas.

```powershell
$code = "$env:LOCALAPPDATA\Programs\Microsoft VS Code\bin\code.cmd"
```

Attendu : aucune sortie. `Test-Path $code` donne `True`. Pour une installation de VS Code pour tous les utilisateurs, le chemin est `"$env:ProgramFiles\Microsoft VS Code\bin\code.cmd"`.

```powershell
$profilHote = Join-Path $env:TEMP "vscode-hote-banc-essai"
```

Attendu : aucune sortie. Ce dossier contiendra les réglages de l'instance séparée.

```powershell
& $code --user-data-dir "$profilHote" --disable-extensions --extensionDevelopmentPath "$PWD" "$PWD"
```

Attendu : une nouvelle fenêtre s'ouvre.

- `--user-data-dir` crée l'instance séparée, avec ses propres réglages.
- `--disable-extensions` désactive les extensions installées, dont la version publiée de celle-ci. L'extension en développement reste chargée.
- `--extensionDevelopmentPath` charge l'extension depuis le dépôt.

Dans l'hôte :

1. Choisissez « Continue without Signing In » si VS Code propose de se connecter.
2. Faites confiance au dossier si VS Code le demande.
3. Vérifiez que le titre de la fenêtre commence par « [Extension Development Host] ».
4. Lancez la commande « Developer: Show Running Extensions » : Skills & Rules Manager figure dans la liste.
5. Repérez l'icône de l'extension dans la barre d'activité, sous celle des extensions.

Ne cliquez jamais sur « Reload and Enable Extensions » : l'hôte rechargerait les extensions installées, dont la version publiée de celle-ci.

## 2 — Faux « vrais » fichiers, puis déploiement

**Ce qu'on vérifie.** Avant de déployer, l'extension liste les vrais fichiers qu'elle va sauvegarder, puis elle signale le banc actif partout.

Dans le terminal de la fenêtre principale :

```powershell
$utf8 = [System.Text.UTF8Encoding]::new($false)
```

Attendu : aucune sortie. C'est l'encodage UTF-8 sans BOM, pour écrire des octets exacts.

```powershell
[System.IO.File]::WriteAllText("$PWD\CLAUDE.md", "# Vrai CLAUDE.md (test manuel)`r`nÉté, façade.`r`n", $utf8)
```

Attendu : aucune sortie. Le fichier fait 49 octets, avec des fins de ligne CRLF.

```powershell
[System.IO.File]::WriteAllText("$PWD\.mcp.json", "{ `"mcpServers`": {} }`n", $utf8)
```

Attendu : aucune sortie. Le fichier fait 21 octets.

```powershell
$avant = Get-FileHash CLAUDE.md, .mcp.json -Algorithm SHA256 | Select-Object Path, Hash
```

Attendu : aucune sortie. `$avant` garde les deux empreintes.

```powershell
$datesAvant = Get-Item CLAUDE.md, .mcp.json | Select-Object Name, @{ n = 'Utc'; e = { $_.LastWriteTimeUtc.ToString('yyyy-MM-dd HH:mm:ss.fff') } }; $datesAvant
```

Attendu : les deux dates de dernière écriture, en UTC, à la milliseconde.

Dans l'hôte, ouvrez l'extension, puis cliquez sur « ⚡ Tous » dans le banc d'essai.

Attendu :

- Une fenêtre annonce le déploiement et liste `.mcp.json` et `CLAUDE.md`, qui seront sauvegardés puis restaurés au vidage. Cliquez sur « Déployer ».
- Une notification annonce « 🧪 Scénarios « all » injectés (31 fichiers). » et les 2 vrais fichiers sauvegardés. Elle se masque d'elle-même : si elle a disparu, retrouvez-la dans le centre de notifications (l'icône de cloche de la barre d'état).
- La barre d'état affiche « ⚠️ Banc d'essai actif ».
- Un bandeau « ⚠️ Banc d'essai actif » s'affiche en haut de la barre latérale, avec un bouton « Vider et restaurer ».
- Le même bandeau s'affiche dans le Grand Dashboard.
- Côté Claude Code, le `CLAUDE.md` local porte le badge « 🧪 Test Scénario », mais pas « Consignes du projet ».

Faites maintenant la partie 9 (profil Antigravity), pendant que le banc est déployé, puis revenez à la partie 3.

## 3 — Sauvegarde, refus du script, avertissement au démarrage

**Ce qu'on vérifie.** Les originaux sont sauvegardés sous des noms qu'aucun agent ne lit, l'index ne contient aucun chemin absolu, et un script refuse de redéployer un banc actif.

```powershell
Get-ChildItem .banc-essai-sauvegarde -Recurse -File | Select-Object -ExpandProperty Name
```

Attendu : `index.json`, `.mcp.json.sauvegarde` et `CLAUDE.md.sauvegarde`, dans un ordre quelconque.

```powershell
Get-Content .banc-essai-sauvegarde\index.json -Encoding utf8
```

Attendu : deux entrées, `.mcp.json` et `CLAUDE.md`, avec des chemins relatifs (`copie` : `racine/…`), les tailles 21 et 49, une `date` et un champ `dateNs`.

```powershell
(Get-Content .scenario-manifest.json -Encoding utf8 | ConvertFrom-Json).etat
```

Attendu : `deploye`.

```powershell
npm run test:deploy-claude; $LASTEXITCODE
```

Attendu : l'encadré « ⚠️ Banc d'essai actif », le refus « Un banc d'essai est déjà déployé (…) », le conseil (« Lancez « npm run test:clean »… »), puis `2`.

Dans l'hôte, lancez « Developer: Reload Window ».

Attendu : un avertissement indique que le banc d'essai est encore déployé et propose « Vider et restaurer » ou « Plus tard ». Cliquez sur « Plus tard » : le bandeau et la barre d'état restent affichés.

## 4 — Fixture modifiée : annulation

**Ce qu'on vérifie.** Une fixture modifiée pendant le test n'est jamais écrasée sans accord, et « Cancel » ne modifie rien.

```powershell
Add-Content .agents\rules\02-rule-perm-standard-always-on.md "`nModifié pendant le test manuel." -Encoding utf8NoBOM
```

Attendu : aucune sortie.

```powershell
$h02 = (Get-FileHash .agents\rules\02-rule-perm-standard-always-on.md -Algorithm SHA256).Hash
```

Attendu : aucune sortie. `$h02` garde l'empreinte de la fixture modifiée.

Dans l'hôte, cliquez sur « Vider et restaurer » dans le bandeau, confirmez avec « Vider et restaurer », puis, dans la fenêtre « Écraser et restaurer » qui liste `.agents/rules/02-rule-perm-standard-always-on.md`, cliquez sur « Cancel ».

Attendu : une notification « Vidage annulé : rien n'a été modifié. »

```powershell
(Get-FileHash .agents\rules\02-rule-perm-standard-always-on.md -Algorithm SHA256).Hash -eq $h02
```

Attendu : `True`.

```powershell
Test-Path .banc-essai-sauvegarde, .scenario-manifest.json
```

Attendu : `True` deux fois.

## 5 — Restauration à l'identique

**Ce qu'on vérifie.** Les originaux reviennent octet pour octet, avec leur date, et le banc est entièrement retiré, profil global compris.

Dans l'hôte, cliquez sur « Vider et restaurer », confirmez, puis cliquez sur « Écraser et restaurer ».

Attendu :

- Une notification annonce « 🧹 Banc d'essai vidé : 29 fixture(s) supprimée(s), 2 original(aux) restauré(s). », puis la fixture modifiée écrasée.
- Le bandeau et la barre d'état disparaissent.

```powershell
Compare-Object $avant (Get-FileHash CLAUDE.md, .mcp.json -Algorithm SHA256 | Select-Object Path, Hash) -Property Path, Hash
```

Attendu : aucune sortie, donc des empreintes SHA-256 identiques.

```powershell
Compare-Object $datesAvant (Get-Item CLAUDE.md, .mcp.json | Select-Object Name, @{ n = 'Utc'; e = { $_.LastWriteTimeUtc.ToString('yyyy-MM-dd HH:mm:ss.fff') } }) -Property Name, Utc
```

Attendu : aucune sortie, donc des dates identiques à la milliseconde.

```powershell
Test-Path .banc-essai-sauvegarde, .scenario-manifest.json, .agents\rules\02-rule-perm-standard-always-on.md, "$HOME\.gemini\config\rules\rule-test-doublon.md"
```

Attendu : `False` quatre fois. La règle doublon du profil global est retirée.

```powershell
git status --short
```

Attendu : `?? .mcp.json` et `?? CLAUDE.md` seulement.

## 6 — Même cycle par les scripts

**Ce qu'on vérifie.** Les scripts npm suivent les mêmes règles que les boutons, et l'hôte réagit à leurs changements grâce à son observateur.

```powershell
npm run test:deploy-all
```

Attendu : « Vrais fichiers sauvegardés, restaurés au vidage : » avec `.mcp.json` et `CLAUDE.md`, « Total fichiers déployés : 31 », puis l'encadré « ⚠️ Banc d'essai actif ». Dans l'hôte, le bandeau et la barre d'état apparaissent.

```powershell
npm run test:clean
```

Attendu : « Originaux restaurés : » avec `.mcp.json` et `CLAUDE.md`, puis « Vidage terminé : 29 fixture(s) supprimée(s), 2 original(aux) restauré(s). » Dans l'hôte, le bandeau et la barre d'état disparaissent.

```powershell
Compare-Object $avant (Get-FileHash CLAUDE.md, .mcp.json -Algorithm SHA256 | Select-Object Path, Hash) -Property Path, Hash
```

Attendu : aucune sortie.

## 7 — Arguments invalides

**Ce qu'on vérifie.** Un argument invalide est nommé, avec la ligne d'usage, sans pile d'appels, et rien n'est modifié.

```powershell
npm run test:deploy-all -- --force; $LASTEXITCODE
```

Attendu : « [Scenarios Runner] Erreur : Option inconnue : « --force ». Seule l'option --ecraser est reconnue. », la ligne « [Scenarios Runner] Usage : … », puis `1`. Aucune ligne `at …`.

La commande suivante reproduit volontairement une commande collée deux fois sur une même ligne :

```powershell
npm run test:deploy-all npm run test:deploy-all; $LASTEXITCODE
```

Attendu : « Argument(s) en trop : « run », « test:deploy-all ». », « Racine introuvable : « npm » n'est pas un dossier existant (résolue en …) », la ligne d'usage, puis `1`. Aucune ligne `at …`.

```powershell
Test-Path npm, run, .banc-essai-sauvegarde, .scenario-manifest.json
```

Attendu : `False` quatre fois. Aucun dossier n'a été créé, et rien n'a été déployé.

## 8 — Nettoyage

**Ce qu'on vérifie.** Le dépôt et le poste reviennent à leur état de départ.

```powershell
Remove-Item CLAUDE.md, .mcp.json
```

Attendu : aucune sortie.

```powershell
npm run test:clean
```

Attendu : « Vidage terminé : 0 fixture(s) supprimée(s), 0 original(aux) restauré(s). »

```powershell
git status --short
```

Attendu : aucune ligne.

**Bouton « 🧹 Vider » (à essayer en 0.6.0).** Ce bouton, en bas de la barre latérale, n'a jamais été essayé dans l'extension installée. Dans l'hôte, redéployez le banc par « ⚡ Tous », puis cliquez sur « 🧹 Vider » et confirmez.

Attendu (déduit : le bouton lance la même commande que « Vider et restaurer ») : la même confirmation qu'à la partie 5, puis une notification « 🧹 Banc d'essai vidé : … » ; le bandeau et la barre d'état disparaissent, et `git status --short` ne donne aucune ligne. Une fois la 0.6.0 installée, la même vérification pourra se rejouer dans la fenêtre principale, qui exécutera alors le même code.

Fermez la fenêtre de l'hôte, puis :

```powershell
$profilHote
```

Attendu : un chemin qui se termine par `\vscode-hote-banc-essai`. Ne lancez pas la commande suivante si ce n'est pas le cas.

```powershell
Remove-Item -Recurse -Force $profilHote
```

Attendu : aucune sortie.

```powershell
Test-Path $profilHote
```

Attendu : `False`.

## 9 — Profil Antigravity

**Quand.** Entre la partie 2 et la partie 3 : le banc Antigravity est déployé par « ⚡ Tous », et la règle `glob` `.agents/rules/03-rule-cond-trigger-glob.md` (motifs `"*.ts, *.tsx"`) est en place. Toute la partie se fait dans l'hôte.

**Ce qu'on vérifie.** La pastille du profil indique le profil retenu et l'origine de ce choix. Un changement du réglage `skillsManager.antigravityProfile` relance le scan sans recharger la fenêtre. Le badge de la règle 03, le panneau « ⏱️ Coûts dynamiques » et la seconde jauge suivent le profil.

**Le réglage.** `skillsManager.antigravityProfile` a une portée `machine` : il se change dans les **paramètres utilisateur** de l'hôte (« Preferences: Open User Settings »), et non dans ceux de l'espace de travail. Comme l'hôte a sa propre instance (`--user-data-dir`), ce changement ne touche pas la version installée. Il vaut `auto` au départ.

**Le mode Antigravity.** Le dépôt contient `.claude/` : dans VS Code, l'extension s'ouvre donc en mode Claude Code, où la pastille et la seconde jauge sont masquées. Dans le Grand Dashboard, cliquez sur la pilule « ANTIGRAVITY » de l'en-tête avant la première étape.

### 9.1 — Profil `auto`

Ouvrez le Grand Dashboard, puis placez le pointeur sur la pastille « Profil : … », dans l'en-tête de la jauge « ⚡ Charge Fixe de Démarrage ».

Attendu :

- La pastille dépend du dossier `~/.gemini` du poste, que l'extension lit sans le modifier :
  - « Profil : Antigravity IDE 2.6.0 (détecté) » si `~/.gemini/antigravity/builtin/` ou `~/.gemini/antigravity-ide/.ide_migration` existe, c'est-à-dire sur un poste où Antigravity IDE 2.6.0 a déjà été lancé ;
  - « Profil : Antigravity IDE 2.5.5 (détecté) » si seul `~/.gemini/antigravity-ide/` existe ;
  - « Profil : Antigravity IDE 2.6.0 (non détecté) » si aucun de ces dossiers n'existe.
- L'infobulle donne la raison du choix (par exemple « Données de la génération 2.6.0 trouvées dans .gemini (…) »), la ligne « Version de référence : Antigravity IDE 2.6.0, testée le 2026-10-28. » (ou « Version de référence : Antigravity IDE 2.5.5, testée le 2026-10-21. » pour 2.5.5) et la ligne « Réglage : skillsManager.antigravityProfile (auto, 2.5.5 ou 2.6.0). ».
- La même pastille s'affiche dans la barre latérale.

### 9.2 — Profil `2.5.5` forcé

Dans les paramètres utilisateur de l'hôte, cherchez `skillsManager.antigravityProfile` et choisissez `2.5.5`. Revenez au Grand Dashboard sans recharger la fenêtre.

Attendu :

- La pastille affiche « Profil : Antigravity IDE 2.5.5 (forcé) », et son infobulle contient « Profil 2.5.5 imposé par le réglage skillsManager.antigravityProfile. » et « Version de référence : Antigravity IDE 2.5.5, testée le 2026-10-21. ».
- Dans la colonne Local, la carte de `03-rule-cond-trigger-glob` porte le badge « ⚡ Conditionnel » et la mesure « 0 tok au boot · N tok par fichier correspondant », sans badge « ⛔ Sans effet dans l'IDE 2.6.0 ».
- Le panneau « ⏱️ Coûts dynamiques », sous la jauge, cite la règle 03 sous ses motifs `*.ts` et `*.tsx`. Ils partagent une seule ligne (`*.ts` · `*.tsx`) si aucune autre règle `glob` active, par exemple une vraie règle globale du poste, ne vise un seul des deux.
- La carte de `04-rule-cond-trigger-globs-list` garde « ⛔ Ignorée : liste YAML ».
- La seconde jauge « 🧩 Budget « Other Customizations » (Skills, Workflows & MCP) » n'apparaît pas dans le Grand Dashboard, ni « 🧩 Other Customizations » dans la barre latérale.

### 9.3 — Profil `2.6.0` forcé

Dans les paramètres utilisateur de l'hôte, choisissez `2.6.0`. Revenez au Grand Dashboard sans recharger la fenêtre.

Attendu :

- La pastille affiche « Profil : Antigravity IDE 2.6.0 (forcé) », et son infobulle contient « Profil 2.6.0 imposé par le réglage skillsManager.antigravityProfile. » et « Version de référence : Antigravity IDE 2.6.0, testée le 2026-10-28. ».
- La carte de `03-rule-cond-trigger-glob` porte le badge « ⛔ Sans effet dans l'IDE 2.6.0 », sans « ⚡ Conditionnel », et la mesure « 0 tok au boot (N plein) », sans « par fichier correspondant ». Son interrupteur reste affiché. L'infobulle du badge propose de passer en `model_decision` ou en `always_on`, et précise que l'extension ne modifie pas la règle d'elle-même. Elle date ses mesures par « testé le 2026-10-28 », sans « phase 2b » ni « phase 2c ».
- Le panneau « ⏱️ Coûts dynamiques » ne contient plus aucune ligne de règle `glob`.
- La carte de `04-rule-cond-trigger-globs-list` garde « ⛔ Ignorée : liste YAML ».
- La seconde jauge « 🧩 Budget « Other Customizations » (Skills, Workflows & MCP) » s'affiche sous la jauge des règles, avec la mention « (< 20 000 tokens · 🧪 IDE 2.6.0) », et « 🧩 Other Customizations » s'affiche dans la barre latérale. L'infobulle de la seconde jauge commence par « 📊 Budget "Other Customizations" (skills, workflows et MCP) : … / 20 000 tokens », où 20 000 est le budget du profil 2.6.0 et non un plafond écrit en dur.

### 9.4 — Retour à `auto`

Dans les paramètres utilisateur de l'hôte, choisissez de nouveau `auto` (ou « Reset Setting »).

Attendu : la pastille et son infobulle sont de nouveau celles de l'étape 9.1. Revenez ensuite à la partie 3.

## 10 — « + Global » sur l'âme : relecture, Cancel, Installer, .bak

**Ce qu'on vérifie.** Le bouton « + Global » d'une âme du catalogue (`GEMINI.md`, puis `CLAUDE.md`) affiche le contenu intégral dans un document en lecture seule, puis une fenêtre modale « Installer / Cancel » qui cite le nom, la source, la cible et l'action (« crée » ou « remplace »). « Cancel » n'écrit rien. « Installer » crée la cible, ou bien sauvegarde l'ancien fichier en `.bak` avant de le remplacer.

**Sans toucher au vrai profil.** La partie se joue seule, sans le banc d'essai. Le VS Code de test tourne dans une instance isolée (`--user-data-dir`, `--extensions-dir`), lancée depuis l'onglet B, où `USERPROFILE` et `HOME` sont redirigés vers `%TEMP%\srm-scenario-15-4\home`. Le VS Code de test hérite de ces variables (voir les « Pièges connus »). L'isolement est complet en écriture, mais pas en lecture : voir l'étape 10.6.

**Procédure éprouvée.** Toutes les étapes ont été jouées et réussies le 2026-12-07 (testé), sauf mention « déduit » ou « non vérifié ». Suivez-les telles qu'elles sont écrites, sans rien improviser.

**Vocabulaire.** Chaque consigne nomme la fenêtre visée :

- l'**onglet A** et l'**onglet B** sont deux onglets PowerShell 7 de Windows Terminal ;
- le **VS Code de test** est la fenêtre VS Code isolée, dont le titre est « [Extension Development Host] projet » ;
- le **VS Code habituel** est le VS Code de tous les jours, ouvert par le raccourci habituel : il reste fermé pendant tout le scénario.

**Règle.** Toutes les commandes se lancent dans l'onglet A, sauf le lancement du VS Code de test, qui se fait dans l'onglet B. L'onglet A n'est jamais redirigé.

### Prérequis de la partie 10 (testé)

1. Fermez **toutes** les fenêtres de VS Code et d'Antigravity, puis gardez-les fermées jusqu'à la fin du scénario.
   - Pourquoi : une mise à jour de VS Code en attente garde le verrou `vscode-updating`, et aucune nouvelle instance ne démarre, même isolée (voir les « Pièges connus »).
   - La fermeture laisse la mise à jour s'appliquer (le 2026-12-07 : passage à VS Code 1.149.0).
   - Contrôle : `Get-Process Code -ErrorAction SilentlyContinue | Measure-Object | Select-Object Count` doit répondre 0.
   - Après le scénario, rouvrez le VS Code habituel par le raccourci habituel, et non par « Redémarrer pour mettre à jour », qui contournerait ce que fait ce raccourci, comme l'injection des secrets (déduit).
2. Ouvrez Windows Terminal avec **deux onglets PowerShell 7**, renommés **A** et **B** (clic droit sur l'onglet, puis « Renommer l'onglet »).
   - Contrôle dans chaque onglet : `$PSVersionTable.PSVersion` doit afficher 7.x, car `-Encoding utf8NoBOM` n'existe pas dans Windows PowerShell 5.1.
3. Dans les **deux** onglets, placez-vous à la racine du dépôt : `Set-Location "<dépôt>"`.
   - Contrôle : `Test-Path .\package.json` doit répondre `True`, et `git log --oneline -1` doit montrer le commit attendu.
   - Ne collez jamais tel quel un texte de remplacement comme `<dépôt>`.
4. L'onglet **A** n'est jamais redirigé. Ne le fermez jamais avant l'étape 10.7, sinon `$avantAme` est perdu. `clear` est sans danger : il efface seulement l'écran.
5. Appelez toujours `code.cmd` par son chemin complet : sur le poste de test, `code` tout court pointe vers `Code.exe` et non vers `bin\code.cmd`.
   - Contrôle dans l'onglet A : `Test-Path "$env:LOCALAPPDATA\Programs\Microsoft VS Code\bin\code.cmd"` doit répondre `True` (installation pour l'utilisateur).
6. Construction : `npm run bundle` (étape 10.1), c'est-à-dire la version de production, la même que celle du VSIX (`vscode:prepublish`). N'utilisez pas `bundle:dev`.

### 10.0 — Empreinte des vrais fichiers (OBLIGATOIRE, avant tout)

Onglet A :

```powershell
$vraies = "$env:USERPROFILE\.gemini\GEMINI.md", "$env:USERPROFILE\.claude\CLAUDE.md"
```

Attendu : aucune sortie.

```powershell
$avantAme = foreach ($f in $vraies) { if (Test-Path -LiteralPath $f) { "$f | $((Get-FileHash -LiteralPath $f).Hash) | $((Get-Item -LiteralPath $f).LastWriteTimeUtc.ToString('o'))" } else { "$f | absent" } }
```

```powershell
$avantAme
```

Attendu : deux lignes, chacune avec le chemin, l'empreinte SHA-256 et la date UTC, ou bien « absent ». Gardez l'onglet A ouvert jusqu'à l'étape 10.7.

### 10.1 — Préparation et lancement du VS Code de test (testé)

Onglet A :

```powershell
$racine = Join-Path $env:TEMP "srm-scenario-15-4"
```

```powershell
Test-Path $racine
```

Attendu : `False`. Sinon, fermez toute instance qui l'utilise, puis supprimez ce dossier avant de continuer.

```powershell
New-Item -ItemType Directory -Force -Path "$racine\home", "$racine\ud", "$racine\ext", "$racine\projet", "$racine\catalogue\nas", "$racine\catalogue\backup_cerveau_ia\.gemini", "$racine\catalogue\backup_cerveau_ia\.claude" | Out-Null
```

```powershell
Set-Content -Path "$racine\catalogue\backup_cerveau_ia\.gemini\GEMINI.md" -Value "# Âme du catalogue (partie 10)`nMARQUE-CATALOGUE-GEMINI" -Encoding utf8NoBOM
```

```powershell
Set-Content -Path "$racine\catalogue\backup_cerveau_ia\.claude\CLAUDE.md" -Value "# Âme du catalogue (partie 10)`nMARQUE-CATALOGUE-CLAUDE" -Encoding utf8NoBOM
```

```powershell
npm run bundle
```

Attendu : aucune sortie pour les quatre premières commandes, puis `[esbuild] construction terminée.`

Onglet B, déjà placé à la racine du dépôt (prérequis 3) :

```powershell
$racine = Join-Path $env:TEMP "srm-scenario-15-4"
```

```powershell
$env:USERPROFILE = "$racine\home"
```

```powershell
$env:HOME = "$racine\home"
```

```powershell
$code = "$env:LOCALAPPDATA\Programs\Microsoft VS Code\bin\code.cmd"
```

Contrôle avant le lancement, toujours dans l'onglet B :

```powershell
$env:USERPROFILE; $env:HOME; $PWD.Path
```

Attendu : les deux premières lignes se terminent par `\Temp\srm-scenario-15-4\home`, et la troisième est la racine du dépôt. Sinon, ne lancez rien.

Onglet B, lancement **avec `--verbose`** :

```powershell
& $code --verbose --user-data-dir "$racine\ud" --extensions-dir "$racine\ext" --disable-extensions --extensionDevelopmentPath "$PWD" "$racine\projet"
```

Pourquoi `--verbose` : sans cette option, un échec au démarrage reste silencieux. Conséquence : l'onglet B reste occupé jusqu'à la fermeture du VS Code de test. **Toutes les commandes suivantes se lancent dans l'onglet A.**

Dans le **VS Code de test**, dans cet ordre :

- à « Welcome to VS Code », cliquez sur **« Continue without Signing In »**, et ne vous connectez à rien ;
- dans le bandeau « Restricted Mode », cliquez sur **« Manage »**, puis sur **« Trust »**. La question de confiance n'apparaît pas en fenêtre, seulement dans ce bandeau. Attendu : le bandeau et le badge « Restricted Mode » disparaissent ;
- fermez la notification « All installed extensions are temporarily disabled » avec le **X**, **sans** cliquer sur « Reload and Enable Extensions » ;
- ignorez toutes les invitations à vous connecter à GitHub ou à Copilot.

Contrôle : la barre de titre du VS Code de test affiche « [Extension Development Host] projet ».

### 10.2 — Contrôle préalable (testé)

1. Réglez le catalogue :
   - onglet **A** : `"$racine\catalogue\nas"` affiche le chemin ; copiez-le ;
   - **VS Code de test** : Ctrl + Maj + P, puis « Preferences: Open User Settings ». Restez dans l'onglet **User** des réglages, et non Workspace : l'extension ne retient que la valeur de l'utilisateur ;
   - **VS Code de test** : cherchez `skillsManager.nasPath`. Attendu : « 1 Setting Found », « Skills Manager: Nas Path ». Collez le chemin dans le champ ; l'enregistrement est automatique ;
   - **VS Code de test** : fermez les réglages avec le X du panneau « Settings ».
2. **VS Code de test** : ouvrez le Grand Dashboard par l'un ou l'autre de ces deux moyens (les deux sont testés) :
   - Ctrl + Maj + P, tapez `Dashboard`, puis choisissez « Skills & Rules Manager: Ouvrir le Grand Dashboard » ;
   - ou l'icône Skills & Rules Manager, la dernière de la barre d'activité à gauche.
3. **VS Code de test** : cliquez sur la pilule « ANTIGRAVITY » de l'en-tête, puis vérifiez :
   - le catalogue affiche « En ligne », sur `…\Temp\srm-scenario-15-4\catalogue\nas` ;
   - la carte `GEMINI.md` du catalogue (« Âme Système », `MARQUE-CATALOGUE-GEMINI`) a un bouton « + Global », et non « ✓ Global » ;
   - dans la colonne « 2. GLOBAL (Machine) », la ligne `(0) ~/.gemini/GEMINI.md` affiche un compteur à 0. L'affichage `~` ne prouve pas la redirection : **survolez la ligne sans cliquer**. L'infobulle « Ouvrir dans l'Explorateur Windows : … » doit montrer un chemin sous `…\Temp\srm-scenario-15-4\home\.gemini\GEMINI.md`. Ne cliquez pas, sinon l'Explorateur Windows s'ouvre ;
   - la pastille du profil affiche « Antigravity IDE 2.6.0 (non détecté) » : c'est normal, car le dossier personnel redirigé est vide ;
   - l'en-tête affiche la version publiée (0.6.2 le 2026-12-07) : c'est normal tant que la version n'a pas été changée.
4. **ARRÊT** si l'infobulle montre le vrai profil, ou si le catalogue n'est pas en ligne (`nasPath` refusé ou en erreur). Ne cliquez alors sur rien d'autre : fermez le VS Code de test, passez à l'étape 10.7, puis rejouez la partie avec le moyen de repli (ci-dessous), ou arrêtez-vous.

**Moyen de repli (non joué le 2026-12-07).** Lancez le VS Code de test depuis l'onglet B **sans** redirection de `USERPROFILE` et de `HOME`. Dans les paramètres utilisateur du VS Code de test, donnez la valeur `<racine>\home\.gemini\config` à `skillsManager.globalPath`, et `<racine>\home\.claude` à `skillsManager.claudeGlobalPath`, où `<racine>` est la valeur affichée par `$racine` dans l'onglet A. Le contrôle préalable s'applique de la même façon. Avec ce moyen, l'extension lit encore d'autres parties du vrai profil (MCP, mémoire de Claude Code) : ne cliquez que sur les boutons du scénario.

### 10.3 — Antigravity : relecture, puis Cancel (cas a, testé)

1. **VS Code de test** : sur la carte `GEMINI.md` du catalogue, cliquez sur « + Global ».
2. Attendu :
   - un onglet `GEMINI.md` s'ouvre avec les deux lignes de la source (`# Âme du catalogue (partie 10)`, `MARQUE-CATALOGUE-GEMINI`), plus une ligne 3 vide, qui correspond au retour à la ligne final ajouté par `Set-Content` ;
   - une fenêtre modale native de Windows demande « Installer l'âme « GEMINI.md » depuis le catalogue ? ». Son détail donne « Source : … », « Cible : …\home\.gemini\GEMINI.md », « Action : crée le fichier. », puis l'avertissement « Ce fichier sera lu comme instruction par votre agent, dans tous vos projets. Relisez le contenu affiché dans l'éditeur avant de l'installer. » ;
   - la source est tronquée au milieu (`…\catalogue\backup_ce…\GEMINI.md`) : elle est citée, comme le demande la règle 06, mais pas en entier. Ce n'est pas un échec ;
   - les boutons s'appellent « Installer » et **« Cancel »** : ce libellé vient de la fenêtre native, et non de l'extension.
3. **VS Code de test** : cliquez sur « Cancel ». Attendu : la notification « Import de "GEMINI.md" annulé : rien n'a été écrit. ».
4. Onglet **A** :

   ```powershell
   Test-Path "$racine\home\.gemini\GEMINI.md"
   ```

   Attendu : `False`.
5. Contrôle de la lecture seule. **VS Code de test** : cliquez dans l'onglet `GEMINI.md` et tapez une lettre. Attendu : « Cannot edit in read-only editor », et rien ne s'écrit. Fermez ensuite cet onglet avec son X, en gardant le Dashboard ouvert.

### 10.4 — Antigravity : remplacement et .bak (cas c, testé)

1. **N'actualisez pas** le tableau de bord. Onglet **A** :

   ```powershell
   New-Item -ItemType Directory -Force -Path "$racine\home\.gemini" | Out-Null
   ```

   ```powershell
   Set-Content -Path "$racine\home\.gemini\GEMINI.md" -Value "ANCIEN" -Encoding utf8NoBOM
   ```

   ```powershell
   Get-Content -LiteralPath "$racine\home\.gemini\GEMINI.md"
   ```

   Attendu : `ANCIEN`.
2. **VS Code de test** : la carte `GEMINI.md` du catalogue affiche encore « + Global ». Le cas c est donc atteignable dans l'interface. Cliquez dessus.
3. Attendu : de nouveau l'onglet `GEMINI.md` en lecture seule, puis la fenêtre modale, avec la même cible et « Action : remplace le fichier existant ; l'ancien contenu sera sauvegardé dans GEMINI.md.<AAAAMMJJ-HHMMSS>.bak, à côté de la cible. ». L'horodatage est à l'heure locale.
4. **VS Code de test** : cliquez sur « Installer ». Attendu : la notification « Import réussi ! "GEMINI.md" a été copié vers Global PC. L'ancienne âme a été sauvegardée dans …\home\.gemini\GEMINI.md.<AAAAMMJJ-HHMMSS>.bak. »
   - La notification est coupée à l'écran : cliquez sur la **cloche**, en bas à droite de la barre d'état, pour lire le texte complet.
5. Onglet **A** :

   ```powershell
   Get-Content -LiteralPath "$racine\home\.gemini\GEMINI.md"
   ```

   Attendu : les deux lignes du catalogue, dont `MARQUE-CATALOGUE-GEMINI`.

   ```powershell
   Get-ChildItem -LiteralPath "$racine\home\.gemini" -Filter "GEMINI.md.*.bak" | Get-Content
   ```

   Attendu : `ANCIEN`. La ligne vide qui le précède vient de l'affichage de PowerShell : le `.bak` fait 8 octets, soit `ANCIEN` plus le retour à la ligne de Windows (mesuré à l'étape 10.5).

Si le bouton était devenu inactif avant le clic (« ✓ Global »), notez « c non atteignable » dans la grille : ce cas reste couvert par le test automatique `test/common-import-ame-globale.test.ts` (test 3).

### 10.5 — Antigravity : la garde, puis la création (cas b, testé)

1. **VS Code de test** : fermez l'onglet `GEMINI.md`, puis cliquez sur **« Recharger »**, en haut à droite du tableau de bord. Ce bouton suffit pour actualiser.
2. Attendu :
   - la carte `GEMINI.md` du catalogue affiche « ✓ Global », grisé ;
   - la colonne Global affiche `(1) ~/.gemini/GEMINI.md`, avec une carte `GEMINI.md` « Âme Système », « Always-On », qui contient `MARQUE-CATALOGUE-GEMINI` ;
   - la jauge affiche « Âme (global) (1) », 30 tokens.
3. Onglet **A** :

   ```powershell
   Get-ChildItem -LiteralPath "$racine\home\.gemini" -File | Select-Object Name, Length
   ```

   Attendu : `GEMINI.md` (57 octets) et `GEMINI.md.<AAAAMMJJ-HHMMSS>.bak` (8 octets).
4. Onglet **A** :

   ```powershell
   Remove-Item -LiteralPath "$racine\home\.gemini" -Recurse -Force
   ```

5. **VS Code de test** : cliquez sur « Recharger ». Attendu : le bouton redevient « + Global », et la colonne Global revient à `(0)`, avec « Aucun élément global ».
6. **VS Code de test** : cliquez sur « + Global ». Attendu : l'onglet en lecture seule, puis la fenêtre modale avec « Action : crée le fichier. », sans mention de `.bak`. Cliquez sur « Installer ». Attendu : la notification « Import réussi ! "GEMINI.md" a été copié vers Global PC. ».
7. Onglet **A** : relancez la même commande `Get-ChildItem` qu'au point 3. Attendu : un seul fichier, `GEMINI.md`, de 57 octets, sans `.bak`. `Get-Content -LiteralPath "$racine\home\.gemini\GEMINI.md"` montre `MARQUE-CATALOGUE-GEMINI` (contrôle ajouté, non joué le 2026-12-07).

### 10.6 — Claude Code : le même parcours (cas d, testé)

1. Contrôle préalable côté Claude. **VS Code de test** : fermez l'onglet `GEMINI.md`, puis cliquez sur la pilule « CLAUDE ». Attendu :
   - la carte `CLAUDE.md` du catalogue contient `MARQUE-CATALOGUE-CLAUDE` (56 caractères, 21 tokens), et son bouton « + Global » est actif ;
   - la colonne Global affiche `(0) ~/.claude/CLAUDE.md`. Au survol, sans cliquer, l'infobulle montre `…\srm-scenario-15-4\home\.claude\CLAUDE.md`.
2. **Le vrai `~/.claude/CLAUDE.md` est lu (testé, jamais écrit).** La colonne « 3. LOCAL » affiche « Dossiers parents (1) » : `../../../../../.claude/CLAUDE.md`, en « Lecture seule ». C'est le vrai `CLAUDE.md` du poste : le dossier de test est sous `%TEMP%`, lui-même sous le vrai profil, et l'extension remonte les dossiers parents à partir de `projet` jusqu'à `C:\Users\<utilisateur>`. La redirection de `USERPROFILE` ne change pas ce parcours.
   - Il n'y a pas de risque d'écriture : la carte est en lecture seule et n'a pas de bouton « + Global ». Ne cliquez rien sur cette carte. La comparaison des empreintes de l'étape 10.7 l'a confirmé.
   - L'isolement n'est donc pas complet **en lecture**.
   - Placer le dossier de test **hors du profil utilisateur** éviterait cette lecture (non vérifié) : cette piste ne remplace pas la procédure actuelle.
3. Cas a côté Claude. **VS Code de test** : cliquez sur « + Global » de la carte `CLAUDE.md` du catalogue. Attendu : un onglet `CLAUDE.md` avec `MARQUE-CATALOGUE-CLAUDE`, puis la fenêtre modale « Installer l'âme « CLAUDE.md » depuis le catalogue ? », avec la cible `…\home\.claude\CLAUDE.md`, « Action : crée le fichier. » et la source tronquée de la même façon (`backup_c…`). Cliquez sur « Cancel ». Attendu : la notification « Import de "CLAUDE.md" annulé : rien n'a été écrit. ». Onglet **A** :

   ```powershell
   Test-Path "$racine\home\.claude\CLAUDE.md"
   ```

   Attendu : `False`.
   - Le contrôle de la lecture seule n'a pas été rejoué côté Claude : c'est le même mécanisme que pour `GEMINI.md` (déduit).
4. Cas c côté Claude. Sans actualiser, onglet **A** :

   ```powershell
   New-Item -ItemType Directory -Force -Path "$racine\home\.claude" | Out-Null
   ```

   ```powershell
   Set-Content -Path "$racine\home\.claude\CLAUDE.md" -Value "ANCIEN" -Encoding utf8NoBOM
   ```

   **VS Code de test** : le bouton est encore « + Global » ; cliquez dessus. Attendu : la fenêtre modale dit « remplace le fichier existant ; l'ancien contenu sera sauvegardé dans CLAUDE.md.<AAAAMMJJ-HHMMSS>.bak, à côté de la cible ». Cliquez sur « Installer ». Attendu : la notification « Import réussi ! "CLAUDE.md" a été copié vers Global PC. L'ancienne âme a été sauvegardée dans …\home\.claude\CLAUDE.md.<AAAAMMJJ-HHMMSS>.bak. ». Onglet **A** :

   ```powershell
   Get-ChildItem -LiteralPath "$racine\home\.claude" -File | Select-Object Name, Length
   ```

   Attendu : `CLAUDE.md` (57 octets) et `CLAUDE.md.<AAAAMMJJ-HHMMSS>.bak` (8 octets). `Get-Content -LiteralPath "$racine\home\.claude\CLAUDE.md"` montre `MARQUE-CATALOGUE-CLAUDE` (commande ajoutée ; contenu observé le 2026-12-07).
5. Garde côté Claude. **VS Code de test** : fermez l'onglet `CLAUDE.md`, puis cliquez sur « Recharger ». Attendu :
   - la carte du catalogue affiche « ✓ Global », grisé ;
   - la colonne Global affiche `(1) ~/.claude/CLAUDE.md`, avec une carte « Always-On » qui contient `MARQUE-CATALOGUE-CLAUDE` ;
   - la jauge affiche « Âme (total) (2) » : 21 tokens pour l'âme de test, plus ceux du vrai `CLAUDE.md` lu par les dossiers parents (point 2), dont le nombre dépend du poste.
6. Cas b côté Claude :
   - onglet **A** : `"$racine\home\.claude"` affiche un chemin qui se termine par `\srm-scenario-15-4\home\.claude`. Sinon, **ARRÊT**, car la commande suivante supprime un dossier nommé `.claude` ;
   - onglet **A** :

     ```powershell
     Remove-Item -LiteralPath "$racine\home\.claude" -Recurse -Force
     ```

   - **VS Code de test** : cliquez sur « Recharger ». Attendu : le bouton redevient « + Global » ;
   - **VS Code de test** : cliquez sur « + Global ». Attendu : la fenêtre dit « Action : crée le fichier. », sans `.bak`. Cliquez sur « Installer ». Attendu : la notification « Import réussi ! "CLAUDE.md" a été copié vers Global PC. » ;
   - onglet **A** : relancez la commande `Get-ChildItem` du point 4. Attendu : un seul fichier, `CLAUDE.md`, de 57 octets.

### 10.7 — Fin et comparaison (OBLIGATOIRE, testé)

1. **VS Code de test** : fermez la fenêtre. L'onglet **B** reprend la main ; fermez-le avec `exit`.
2. Onglet **A** : `$racine` affiche un chemin qui se termine par `\Temp\srm-scenario-15-4`. Sinon, **ARRÊT**.
3. Onglet **A** :

   ```powershell
   Remove-Item -LiteralPath $racine -Recurse -Force
   ```

   ```powershell
   Test-Path $racine
   ```

   Attendu : `False`. Si un fichier est signalé comme utilisé, attendez une dizaine de secondes, le temps que VS Code finisse de se fermer, puis relancez la suppression.
4. Onglet **A** : recalculez `$apresAme` avec la même commande que `$avantAme`, puis comparez :

   ```powershell
   $apresAme = foreach ($f in $vraies) { if (Test-Path -LiteralPath $f) { "$f | $((Get-FileHash -LiteralPath $f).Hash) | $((Get-Item -LiteralPath $f).LastWriteTimeUtc.ToString('o'))" } else { "$f | absent" } }
   ```

   ```powershell
   Compare-Object $avantAme $apresAme
   ```

   Attendu : **aucune sortie**. La moindre différence d'empreinte ou de date est un **échec bloquant de la publication**.
5. Rouvrez ensuite le VS Code habituel par le raccourci habituel (prérequis 1).

---

## Pièges connus

- **Une seule commande par ligne.** Une commande collée deux fois sur la même ligne transmet des arguments en trop au script (voir la partie 7).
- **Le même terminal du début à la fin.** `$utf8`, `$avant`, `$datesAvant`, `$h02`, `$code` et `$profilHote` n'existent que dans le terminal qui les a définis.
- **Rien à cliquer dans la fenêtre principale.** Elle exécute la version installée de l'extension, avec ses propres règles de nettoyage. Seule la fenêtre « [Extension Development Host] » exécute la version du dépôt.
- **L'hôte hérite des variables d'environnement du terminal** qui l'a lancé. `--disable-extensions` empêche les autres extensions d'y accéder.
- **Ne vous connectez à aucun compte dans l'hôte** : le dossier temporaire garderait des informations d'identification jusqu'à sa suppression.
- **Les dates sont en UTC** (`LastWriteTimeUtc`).
- **Partie 10 : ne redirigez jamais `USERPROFILE` dans l'onglet A.** Les variables `$vraies`, `$avantAme` et `$racine` de l'onglet A servent jusqu'à l'étape 10.7 ; l'onglet B ne sert qu'à lancer le VS Code de test.
- **Partie 10 : une mise à jour de VS Code en attente bloque le lancement.** Elle garde le verrou `vscode-updating`, et aucune nouvelle instance ne démarre, même isolée. Le VS Code de test se ferme alors sans fenêtre ni message, avec un dossier de journaux vide. Seul `--verbose` affiche la cause : `checkInnoSetupMutex: vscode-updating is held…`, puis `Error: Code is currently being updated. Please wait for the update to complete before launching.` Fermez toutes les fenêtres de VS Code et d'Antigravity : la mise à jour s'applique, et le lancement redevient possible.
- **Partie 10 : le mode restreint ne pose pas de question en fenêtre.** La confiance dans le dossier `projet` se donne seulement dans le bandeau « Restricted Mode » du VS Code de test : « Manage », puis « Trust ».
- **Partie 10 : `code` n'est pas `code.cmd`.** Sur le poste de test, `code` tout court pointe vers `Code.exe` et non vers `bin\code.cmd`. Appelez toujours `code.cmd` par son chemin complet (variable `$code`).
- **Partie 10 : `--verbose` occupe l'onglet B.** L'onglet B reste bloqué jusqu'à la fermeture du VS Code de test. Toutes les autres commandes se lancent dans l'onglet A, y compris l'affichage des chemins.
- **Partie 10 : le vrai `CLAUDE.md` est lu par les dossiers parents.** Quand le dossier de test est sous le profil (`%TEMP%`), la colonne « 3. LOCAL » côté Claude affiche le vrai `~/.claude/CLAUDE.md` en lecture seule, sous « Dossiers parents », et la jauge le compte. La redirection de `USERPROFILE` ne change pas ce parcours. Ce n'est pas un échec : ne cliquez rien sur cette carte, et l'étape 10.7 vérifie qu'il n'a pas changé. Placer le dossier de test hors du profil est une piste non vérifiée.
- **Le « doublon actif » côté Claude Code.** La jauge Claude Code compte comme doublon actif le `CLAUDE.md` global et celui du projet. Ce comportement connu est à l'étude : ce n'est pas un échec du test.

## Grille de résultats

À remplir à chaque passage : ✅ conforme, ❌ écart (à décrire dans les remarques), – non exécuté.

| Date | Commit ou version | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Remarques |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-10-23 | `2dde2ba` | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | – | – | 9 : partie ajoutée le 2026-11-03. 5 : date de `.mcp.json` restaurée avec 1 ms d'avance (arrondi). 7 : commande collée deux fois, pile d'appels affichée ; `--force` non essayé. 8 : le dossier temporaire s'appelait alors `vscode-hote-l2b`. Les écarts des parties 5 et 7 sont corrigés par `1a9f18c` et couverts par des tests automatiques ; ils ont été revérifiés à la main le 2026-11-04. |
| 2026-11-04 | `1851945` | ✅ | ✅ | ✅ | – | ✅ | ✅ | – | ✅ | ✅ | ✅ | – | 2 : la notification de déploiement se masque d'elle-même ; elle reste dans le centre de notifications (cloche). 3 et 6 : non jouées, code inchangé depuis le passage conforme du 2026-10-23 (inspection L11). 5 : empreintes et dates identiques à la milliseconde, correctif `1a9f18c` vérifié ; fin de la notification coupée à l'écran, non lue. 7 : `--force` et commande collée deux fois, erreur nommée sans pile d'appels, correctif `1a9f18c` vérifié. 9 : premier passage ; `auto` (2.6.0 détecté), `2.5.5` forcé, `2.6.0` forcé et retour à `auto` conformes, sans rechargement. Faute cosmétique dans l'infobulle de la pastille : « Comportement de Antigravity » (reportée). |
| 2026-11-17 | `d5d96f0` (0.5.1) | ✅ | ✅ | ✅ | – | ✅ | ✅ | – | ✅ | ✅ | ✅ | – | 3 et 6 : non jouées, code du banc inchangé. 5 : un skill désactivé par erreur pendant la partie 9, puis rétabli. Vérifications de la 0.5.1 dans VS Code et dans Antigravity : conformes. |
| 2026-12-07 | `dffd5d7` (code de la 0.6.3) | – | – | – | – | – | – | – | – | – | – | ✅ | Partie 10 seule, premier passage, avec VS Code 1.149.0, jouée sur la construction `npm run bundle` et non sur le VSIX ; le VSIX de la 0.6.3 fait l'objet d'un contrôle visuel séparé. Parties 0 à 9 non jouées : selon `git diff --stat v0.6.2..HEAD`, aucun fichier du banc d'essai (parties 0 à 8) ni du profil Antigravity (partie 9) n'a changé depuis la 0.6.2. Tous les cas sont conformes, côté Antigravity comme côté Claude Code : contrôle préalable, cas a (relecture, puis « Cancel »), cas c (remplacement et `.bak`), garde « ✓ Global » après « Recharger », cas b (création sans `.bak`) ; 10.7 : `Compare-Object` sans sortie, vrais `GEMINI.md` et `CLAUDE.md` inchangés. Le contrôle de la lecture seule n'a pas été rejoué côté Claude Code (même mécanisme, déduit). Améliorations notées, sans blocage : la source tronquée dans la fenêtre modale, et la lecture du vrai `CLAUDE.md` par les dossiers parents (10.6). |
