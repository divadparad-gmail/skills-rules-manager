# Journal des modifications

Toutes les évolutions notables de l'extension sont consignées ici.
Le format s'inspire de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et la numérotation suit [SemVer](https://semver.org/lang/fr/).

## [Non publié]

## [0.6.3] — 2026-12-07

### Sécurité

- Le bouton « + Global » d'une âme du catalogue (`GEMINI.md` pour Antigravity, `CLAUDE.md` pour Claude Code) n'écrit plus rien sans relecture. Le contenu intégral s'ouvre dans un éditeur en lecture seule, puis une fenêtre modale cite le nom, la source, la cible et l'action (« crée le fichier » ou « remplace le fichier existant »). Annuler n'écrit rien. Une âme déjà présente est sauvegardée à côté de la cible, sous le nom `<fichier>.<AAAAMMJJ-HHMMSS>.bak`, avant d'être remplacée.
- Les imports depuis le Grand Dashboard sont mieux validés.

### Modifications

- Le guide intégré ne décrit plus la synchronisation automatique d'un élément local vers le profil global et vers le catalogue.

## [0.6.2] — 2026-11-25

### Ajouts

- Une carte Global ou Local dont le fichier principal diffère du fichier du catalogue de même nom porte le badge « ≠ Différent du catalogue », en lecture seule. Pour un skill, seul le `SKILL.md` est comparé ; les différences de fins de ligne sont ignorées, et aucun badge n'apparaît quand le catalogue est hors ligne. L'infobulle donne le chemin du fichier du catalogue.

### Modifications

- Avec le profil Antigravity, le coût d'un skill du catalogue NAS est désormais calculé sur la ligne d'index qu'il aurait une fois déployé dans le Global, chemin de déploiement compris. Il est donc identique au coût affiché pour la copie globale du même skill. Le décompte de Claude Code ne change pas.

## [0.6.1] — 2026-11-24

### Modifications

- Dans le Grand Dashboard et dans la barre latérale, l'en-tête de la jauge de charge de démarrage montre « utilisé | disponible » juste après le budget conseillé, et les pastilles (part de la fenêtre 1M, doublon, profil) sont regroupées à droite. La jauge « Other Customizations » suit la même disposition. Quand la fenêtre est étroite, les pastilles passent proprement à la ligne.
- Dans le résumé du guide de la barre latérale (onglet Claude Code), la ligne des skills ne dit plus qu'un skill limité par `paths` est chargé automatiquement : elle dit qu'il devient disponible après l'accès à un fichier correspondant, comme le guide complet.
- Quand `gpt-tokenizer` ne peut pas être chargé, le décompte de repli (1 token pour 4 caractères) n'est plus silencieux : la mention « ⚠️ repli actif : estimation approximative » s'affiche à côté de la note d'estimation, et une ligne est écrite une fois par session dans le journal de sortie « Skills & Rules Manager ».

## [0.6.0] — 2026-11-24

### Ajouts

- En mode Claude Code, l'extension lit désormais tous les fichiers de mémoire que Claude Code charge au démarrage : le `.claude/CLAUDE.md` et le `CLAUDE.local.md` du projet après son `CLAUDE.md`, puis ceux des dossiers parents, de la racine du disque vers le projet. Un fichier atteint par plusieurs chemins n'a qu'une carte : le `CLAUDE.md` global n'est jamais compté deux fois.
- Les imports `@chemin` des fichiers de mémoire (le `CLAUDE.md` global, ceux du projet et ceux des dossiers parents) ont chacun leur carte, comptée jusqu'au quatrième saut. Un fichier importé au cinquième saut a une carte « Non chargé », à 0. Les imports écrits dans un bloc de code, un segment de code ou entre guillemets sont ignorés, comme le fait Claude Code.
- `AGENTS.md` et `.claude/AGENTS.md`, du projet et des dossiers parents, sont comptés seulement si aucun `CLAUDE.md`, `.claude/CLAUDE.md` ni `CLAUDE.local.md` n'existe dans le dossier de travail ni au-dessus. Sinon, leur carte porte « ⏭️ Ignoré : un CLAUDE.md est présent », à 0.
- Le `MEMORY.md` de la mémoire automatique de Claude Code est compté sur une ligne à part de la jauge, « Mémoire automatique, écrite par Claude ». Quand son emplacement ne peut pas être déterminé avec certitude, la ligne l'indique et compte 0.
- Les cartes des fichiers que l'extension ne doit pas modifier (fichiers hors du projet, fichiers écrits par Claude) sont en lecture seule : elles portent un cadenas avec sa raison, sans interrupteur ni bouton de suppression.
- La jauge se met à jour quand ces fichiers changent, y compris hors de l'espace de travail : `CLAUDE.local.md`, fichiers importés, mémoire des dossiers parents, `CLAUDE.md` global, `MEMORY.md` et `settings.json` du profil de Claude Code.

### Modifications

- **Les imports que l'extension ne lit pas.** Un import d'un fichier de mémoire du projet ou d'un dossier parent qui sort du dossier de travail n'est lu que s'il se trouve sous votre dossier personnel ou, sous Windows, sur le même lecteur que le dossier de travail (sur les autres systèmes, sous l'un des dossiers parents du dossier de travail, sauf la racine du disque). L'extension ne lit pas les autres et ne les surveille pas : ils comptent 0, leurs propres imports ne sont pas développés, et leur carte, en lecture seule, affiche leur chemin complet avec l'un de ces badges :
  - « 🌐 Chemin réseau : non lu », pour un chemin réseau (`\\hôte\…`, `//hôte/…` ou une forme équivalente) ;
  - « 💽 Hors des dossiers admis : non lu », pour un autre lecteur ou un dossier extérieur.

  Claude Code ne charge ces fichiers qu'après votre approbation ; l'infobulle de chaque badge le rappelle. Les imports du `CLAUDE.md` global ne sont pas concernés.
- Les règles et les `CLAUDE.md` de Claude Code sont comptés sans leur frontmatter ni leurs commentaires HTML, que Claude Code retire avant de les injecter. Leur coût affiché baisse quand ils en contiennent.
- Une règle de Claude Code qui déclare des `paths` coûte 0 au démarrage, puisqu'elle n'est chargée qu'à la lecture ou la modification d'un fichier correspondant. À l'inverse, une règle dont le YAML du frontmatter est invalide est comptée comme permanente, car Claude Code la charge à chaque session.
- Un skill de Claude Code est compté par sa ligne « - nom: description », sans son chemin, avec la description et `when_to_use` coupées à 1 536 caractères ; le badge « Description coupée » signale la coupe. Un skill déclaré avec `disable-model-invocation: true` ou avec des `paths` coûte 0 au démarrage, avec les badges « Invocation manuelle seulement » ou « Sur fichier correspondant ».
- Quand un skill personnel et un skill du projet portent le même nom, seule la copie personnelle est comptée si la copie personnelle est listée au démarrage, comme Claude Code le fait : la copie du projet est masquée, sans doublon ni gaspillage signalé.
- Le guide (onglet Claude Code) indique qu'une règle conditionnelle coûte 0 au démarrage, et qu'un skill à invocation manuelle, limité par `paths` ou masqué par un homonyme n'est pas listé au démarrage.
- Les infobulles de la pastille du profil d'Antigravity et de la jauge « Other Customizations » sont corrigées : elles citent la version de référence et sa date de test, et la jauge affiche le budget reçu.
- La commande devient « Autoriser l'hôte NAS (UNC) dans la sécurité de l'éditeur » ; sa confirmation et son message nomment l'éditeur dans lequel elle s'exécute (VS Code ou Antigravity), et le bouton du bandeau devient « Débloquer l'hôte ».
- Le README gagne une section « Premiers pas », une description de l'autorisation de l'hôte NAS et une section « Limites connues ».

### Corrections

- La bascule d'un skill global de Claude Code n'écrit plus le fichier `skills.json` d'Antigravity : le skill est activé ou désactivé par le seul renommage de son `SKILL.md`.
- Un changement du réglage `skillsManager.claudeGlobalPath` relance le scan, sans attendre un rafraîchissement manuel.

## [0.5.1] — 2026-11-17

### Sécurité

- Les chemins du catalogue NAS (`skillsManager.nasPath`), du dossier de profil d'Antigravity (`skillsManager.globalPath`), du dossier de profil de Claude Code (`skillsManager.claudeGlobalPath`) et du répertoire NAS de la vue Découverte (`antigravity.skills.nasDirectoryPath`), ainsi que l'activation de cette vue (`antigravity.discovery.enabled`), ne sont plus lus que dans les paramètres utilisateur. Une valeur posée dans les réglages d'un espace de travail, par exemple dans le `.vscode/settings.json` d'un dépôt ouvert, est ignorée. Ces cinq réglages sont désormais de portée `machine`.
- L'extension ne modifie plus d'elle-même le réglage `security.allowedUNCHosts`. Elle ne le fait plus qu'au clic, sur le bouton « Débloquer dans VS Code » ou par la commande associée, après une confirmation qui nomme le serveur du catalogue.
- Vérifiez la liste `security.allowedUNCHosts` de vos paramètres utilisateur et retirez-en les serveurs que vous ne reconnaissez pas.

### Modifications

- Si vous définissiez l'un de ces réglages dans les réglages d'un espace de travail, reportez-le dans vos paramètres utilisateur : la valeur de l'espace de travail n'est plus lue.

## [0.5.0] — 2026-11-04

### Ajouts

- Prise en charge d'Antigravity IDE 2.6.0 à côté de la 2.5.5, par un profil de comportement : les profils 2.5.5 et 2.6.0 (version et date testées), le réglage `skillsManager.antigravityProfile` (`auto`, `2.5.5` ou `2.6.0`, portée `machine`) et la détection de la génération par la structure de `~/.gemini` (`antigravity/builtin/`, `antigravity-ide/.ide_migration`, `antigravity-ide/`). Le réglage vaut `auto` par défaut : le profil est déduit de cette structure, qui indique une génération d'Antigravity et non une version exacte, avec un repli sur Antigravity IDE 2.6.0 si rien n'est reconnu. Une valeur invalide mène aussi à la détection. Le profil est transmis aux scanners, et un changement du réglage ou de `skillsManager.globalPath` relance le scan. Une pastille « Profil : Antigravity IDE … (détecté) », « (forcé) » ou « (non détecté) » s'affiche à côté de la jauge des règles, dans le Grand Dashboard et la barre latérale, avec la raison du choix et la date des tests dans son infobulle ; elle est masquée en mode Claude Code. Avant le premier état, l'aide-mémoire et l'infobulle des skills `wf-*` prennent le texte de la 2.6.0. Pour garder le comportement de la 2.5.5, réglez `skillsManager.antigravityProfile` sur `2.5.5`.
- Avec le profil Antigravity IDE 2.6.0, les workflows Markdown de `.agents/workflows/` et de `~/.gemini/config/global_workflows/` sont affichés en lecture seule : aucun coût au démarrage, leur nom et leur description dans la seconde jauge « Other Customizations », leur corps à l'invocation (observé ; injection déduite pour le global). Ceux de `.agent/`, `_agent/` et `_agents/` portent « ❔ Non vérifié » ; ceux de `~/.gemini/config/workflows/` et des `global_workflows/` d'`antigravity-ide/` et d'`antigravity/` portent « ⛔ Sans effet dans l'IDE 2.6.0 », sans être comptés. L'aide-mémoire et l'infobulle des skills `wf-*` ne disent plus que les workflows sont retirés : l'IDE liste encore ceux de `.agents/workflows/` et de `~/.gemini/config/global_workflows/` (observé). Rien ne change avec le profil 2.5.5.
- Avec le profil Antigravity IDE 2.6.0, une seconde jauge affiche le budget « Other Customizations » de 20 000 tokens (observé dans le panneau Settings d'Antigravity IDE 2.6.0 le 2026-10-28, distinct du budget de 20 000 tokens des règles), qui cumule les skills et les serveurs MCP globaux et du projet (`skillsGlobal + skillsLocal + mcpGlobal + mcpLocal`), ainsi que le nom et la description des workflows Markdown. Sa barre a un segment pour ces workflows : ses segments somment au pourcentage affiché. Les skills intégrés et les doublons entre global et projet restent comptés par prudence : le panneau de l'IDE n'affiche pas les skills intégrés (observé, sonde du 2026-11-02), et son traitement des doublons n'est pas vérifié. L'exclusion des grosses personnalisations au-delà du budget est signalée dans l'infobulle comme annoncée par l'IDE et non testée. Le profil 2.5.5 n'affiche pas cette seconde jauge.
- Avec le profil Antigravity IDE 2.6.0, les règles de `.agent/rules/`, `_agent/rules/` et `_agents/rules/` sont lues et cumulées dans cet ordre, même sans dossier `.agents/` (observé en phase 2c pour les règles `always_on`). Quand `.agents/` existe aussi ou que la règle d'une variante n'est pas en `always_on` (cas non vérifiés), la règle reste comptée par prudence et porte le badge « ❔ Non vérifié ». Seul `.agent/skills/` reste lu pour les skills d'ancien emplacement (avec son badge « ❔ Ancien emplacement »), et le déploiement comme l'import ciblent toujours `.agents/`. Le profil 2.5.5 ne lit ni `_agent/` ni `_agents/`.
- En mode Antigravity, le profil de comportement actif est transmis au scan du catalogue NAS (`NasScanner.scan`), pour que les cartes du catalogue affichent le coût et le statut qu'elles auraient une fois déployées. Avec le profil Antigravity IDE 2.6.0, les règles du catalogue sont coupées à la dernière fin de ligne avant 24 000 octets (observé) et leurs règles `glob` portent le badge « ⛔ Sans effet dans l'IDE 2.6.0 » (observé). La carte d'âme `GEMINI.md` du catalogue affiche une estimation pour un déploiement en global : elle est comptée dans l'enveloppe `<RULE[user_global]>` (observé pour l'âme globale), avec la même coupe à la dernière fin de ligne avant 24 000 octets (observée sur deux règles, déduite pour une âme). En local, les deux balises porteraient le chemin complet du `GEMINI.md` du projet, ce que l'infobulle précise. Avec le profil 2.5.5, les données des cartes du catalogue ne changent pas, mais l'infobulle de l'âme du catalogue change à l'écran : elle n'affiche plus « Coût au démarrage : 0 tokens » par erreur, et indique que la carte compte le texte brut, sans enveloppe ni coupe, puis l'enveloppe que l'extension applique une fois l'âme déployée en global ou en local. En mode Claude Code, rien ne change.

### Modifications

- Le profil de comportement porte les chemins de chaque version : skills intégrés et cache des outils MCP sous `~/.gemini/antigravity-ide/` en 2.5.5, sous `~/.gemini/antigravity/` en Antigravity IDE 2.6.0. Un seul dossier de skills intégrés est lu, celui du profil, même quand les deux racines coexistent après la migration. Avec le profil 2.6.0, les skills de l'ancien emplacement `~/.gemini/antigravity/skills/` restent affichés avec le badge « ⛔ Non lu par l'IDE 2.6.0 », sans être comptés ni basculés. La version et la date citées dans les infobulles viennent du profil.
- Avec le profil Antigravity IDE 2.6.0, un skill de plugin, global ou du projet, est compté une seule fois, sans en-tête de section de plugin, comme observé. Un corps trop long est coupé à la dernière fin de ligne avant 24 000 octets : cette règle, observée dans Antigravity IDE 2.6.0 (5 960 octets coupés sur `r-tronque.md`, 15 090 sur la règle 06 du banc d'essai), est signalée dans l'infobulle « ✂️ Tronquée ». Sans aucune fin de ligne avant la limite, l'extension se replie sur une coupe à l'octet, signalée comme non vérifiée. Le profil 2.5.5 garde les deux copies, l'en-tête et la coupe à l'octet.
- Avec le profil Antigravity IDE 2.6.0, une règle `glob` (`globs:` ou `glob:`) porte le badge « ⛔ Sans effet dans l'IDE 2.6.0 » : l'IDE la charge, mais ne l'injecte jamais dans le contexte (mesuré sur dix points d'entrée). Elle sort des coûts dynamiques et des doublons à coût dynamique, reste basculable, et son infobulle propose de passer en `model_decision` ou en `always_on`, sans rien modifier. À l'import ou au déploiement vers Antigravity, les `paths:` d'une règle Claude Code deviennent `trigger: model_decision`, avec une description qui nomme les fichiers visés et les motifs d'origine, sans clé `globs` ni `paths`. Le message précise que l'agent lit le corps d'une règle `model_decision` quand il juge que le sujet correspond (observé dans Antigravity IDE 2.6.0). Une règle déjà en `glob` est copiée telle quelle, avec un avertissement. Le profil 2.5.5 garde le glob.
- Le guide (onglet Antigravity) rattache chaque fait à sa version, Antigravity IDE 2.5.5 ou Antigravity IDE 2.6.0, avec une étiquette à côté du symbole de source et le symbole 🔎 pour un fait déduit : âmes globales dans `<RULE[user_global]>`, variantes du dossier d'agent, coupe sur fin de ligne (observée sur deux règles, déduite pour une âme), règles `glob` sans effet dans l'IDE 2.6.0 (avec un bandeau sur « Le piège glob », gardé pour la 2.5.5), lecture du corps `model_decision` par l'agent, skills intégrés et ancien emplacement non lu, cache MCP, skill de plugin listé une fois, workflows Markdown, pastille du profil, seconde jauge et écart avec le panneau Settings. Un exemple montre la conversion d'une règle `glob` en `model_decision`, telle que l'import la produit. Les points déduits, non vérifiés ou seulement documentés sont marqués comme tels ; la note sur `url` pour un serveur MCP distant suit la documentation consultée le 2026-10-29, et les sept pages officielles de l'IDE sont citées. Le README rattache lui aussi ses faits à leur version, décrit le profil et la seconde jauge, corrige la description de `skillsManager.globalPath` (le dossier `~/.gemini/config`) et présente le réglage `skillsManager.antigravityProfile`.

### Développement

- Les fixtures du banc d'essai ne sont plus suivies par Git : la racine du dépôt n'en contient plus par défaut. `npm run test:deploy-*` les déploie et `npm run test:clean` les retire.
- Un test de `npm test` et un hook `pre-commit` (activé par `npm install` via le script `prepare`, qui règle `core.hooksPath`) refusent de commiter une fixture.
- Le banc d'essai sauvegarde dans `.banc-essai-sauvegarde/` chaque vrai fichier qu'un déploiement remplacerait, vérifie la copie (SHA-256 et taille), puis restaure l'original à l'identique au vidage. Une opération interrompue est reprise au vidage suivant.
- Le bouton « Nettoyer » et `npm run test:clean` suivent la même règle : seuls les fichiers identiques à la fixture déployée sont supprimés. Le critère « identique au catalogue NAS » est abandonné, et un vrai `CLAUDE.md` ou `.mcp.json` n'est plus supprimé.
- Une fixture modifiée pendant le test n'est jamais écrasée sans accord : les scripts refusent (code de sortie 2), sauf avec `-- --ecraser`. Un banc déjà déployé n'est pas redéployé sans être vidé d'abord.
- Un banc d'essai actif ou interrompu est signalé dans la barre d'état, par un bandeau dans la barre latérale et le Grand Dashboard (bouton « Vider et restaurer ») et au démarrage de l'extension. Avant un déploiement, une fenêtre liste les vrais fichiers qui seront sauvegardés et les fichiers identiques à leur fixture ; une fixture modifiée n'est écrasée qu'après la fenêtre « Écraser et restaurer ». Nouvelle commande : « Vider le banc d'essai et restaurer les originaux ».
- Les fichiers de test sont classés par outil, avec les préfixes `antigravity-`, `claude-` et `common-`. Les scripts `npm run test:antigravity`, `npm run test:claude` et `npm run test:common` lancent un seul groupe, et `npm test` les lance tous en une seule exécution. Les scripts de test vident `out-test/` avant de compiler et demandent Node 22 ou plus récent (`engines.node`). Un test refuse un fichier de test sans préfixe et un groupe sans fichier.
- Les tests d'`integrity` sont répartis entre `antigravity-integrity`, `claude-integrity` et `common-integrity`, avec leurs titres et leurs numéros d'origine.
- Un hook `PreToolUse` de Claude Code, déclaré dans `.claude/settings.json` pour les outils Bash et PowerShell (`scripts/garde-git-claude.js`), refuse dans ce dépôt `git clean -x` et `git clean -X`, y compris dans des options groupées comme `-fdx`, ainsi que `git commit --no-verify` et `git commit -n`, même dans des commandes enchaînées ou des sous-commandes. Le refus passe par la décision `deny` documentée, valable dans tous les modes de permission. En cas d'erreur interne, le hook laisse passer la commande avec un avertissement.
- Les deux tests de bout en bout du skill wf-hook, jamais exécutés jusqu'ici, sont lancés par `npm test` et `npm run test:common` sous les noms `common-wf-hook-moteur` et `common-wf-hook-bout-en-bout`. Ils travaillent dans le dossier temporaire du système au lieu de `test/`, et ils sont ignorés, avec leur raison, hors de Windows ou sans Git Bash. Le test de préfixe couvre désormais les fichiers `.test.js`, et un test vérifie que les copies `.agents` et `.claude` de wf-hook restent identiques.
- La garde de confidentialité de la suite « injection-contexte » refuse désormais, dans `resultats/` et `historique/`, tout chemin de lecteur, tout chemin réseau (`\\serveur\…`) et tout chemin du dossier personnel (`~`, `<HOME>`, `%USERPROFILE%`, `$HOME`) hors de `.gemini/` et `.claude/`. Auparavant, un chemin écrit en `~/Documents/…` passait la garde.
- La suite « injection-contexte » garde la baseline d'Antigravity IDE 2.5.5 (2026-10-21) et ajoute celle d'Antigravity IDE 2.6.0 (2026-10-28), avec les mêmes 156 entrées : aucune règle glob ni aucun préambule n'y est injecté, et la section `<plugins>` a disparu. `npm run test:injection` choisit la baseline selon la version notée dans le rapport, et refuse de deviner une version absente ou inconnue ; `SONDE_BASELINE` force le choix. Une attente `null` (S11 en IDE 2.6.0) exige un `null` explicite, distinct d'une valeur absente du rapport. Le rapport de sonde d'Antigravity IDE 2.6.0 du 2026-10-28, caviardé, est ajouté.
- Les dépendances de développement signalées par Dependabot sont mises à jour : `@vscode/vsce` passe de 2.32.0 à 4.1.0 (Node 22 ou plus récent, comme le projet), ce qui retire `markdown-it`, `linkify-it`, `cheerio` et `undici` de l'arbre ; `@azure/identity` et `qs` montent de version. Le code livré ne change pas (`dist/extension.js` identique octet pour octet) ; dans le VSIX, le README et le CHANGELOG s'appellent désormais `readme.md` et `changelog.md`.

### Corrections

- Avec le profil Antigravity IDE 2.6.0, et avant le premier état, l'aide-mémoire Antigravity ne dit plus qu'une règle `glob` est réinjectée à chaque lecture ni qu'un skill de plugin est listé deux fois : il dit que le glob est sans effet dans l'IDE 2.6.0 et propose `model_decision`, et qu'un skill de plugin est listé une fois, sans section (observé). L'infobulle de la seconde jauge dit que le panneau Settings n'affiche pas les skills intégrés (observé, sonde du 2026-11-02) et que le traitement des doublons n'est pas vérifié. L'infobulle des serveurs MCP précise que la correspondance entre le cache et les outils affichés a été observée dans Antigravity IDE 2.5.5, et n'est pas revérifiée dans l'IDE 2.6.0 ; celle des skills ne cite plus de section de plugin dans l'en-tête injecté en IDE 2.6.0 (observé). Pour un workflow global, l'injection du corps à l'invocation est marquée comme déduite ; pour une âme tronquée, la coupe sur fin de ligne est donnée comme déduite de celle des deux règles observées ; les badges « ✂️ Tronquée » et « ⚠️ > 24 Ko » précisent que les inclusions comptées viennent de la documentation. Le texte 2.5.5 de l'aide-mémoire et de l'en-tête des skills ne change pas.
- Les quatre âmes globales d'Antigravity (`~/.gemini/AGENTS.md`, `~/.gemini/GEMINI.md`, `~/.gemini/config/AGENTS.md` et `~/.gemini/config/GEMINI.md`, dans cet ordre) sont comptées dans leur enveloppe réelle, `<RULE[user_global]>`, et non plus avec leur chemin complet écrit deux fois : leur coût au démarrage baisse un peu. Cette enveloppe a été observée pour les quatre fichiers dans Antigravity IDE 2.6.0, et pour `~/.gemini/GEMINI.md` dans Antigravity IDE 2.5.5. Avec le profil 2.5.5, les trois autres fichiers portent le badge « ❔ Non vérifié en 2.5.5 » et restent comptés par prudence. Les âmes du projet et des dossiers parents gardent leur chemin.
- Sans dossier personnel connu (`globalPath` vide), le scan global ne résout plus `AGENTS.md` ni `GEMINI.md` dans le dossier courant de l'hôte. Les skills de l'ancien emplacement `~/.gemini/antigravity/skills/` marqués « ⛔ Non lu » en Antigravity IDE 2.6.0 sont désormais refusés par `ToggleManager.toggleItem` et `DeleteService.deleteResource`, comme les règles de sous-dossier jamais chargées. Les règles d'un plugin (`.agents/plugins/<plugin>/rules/` et `~/.gemini/config/plugins/<plugin>/rules/`), dont le chargement n'a été testé dans aucune version d'Antigravity IDE, restent comptées par prudence et portent le badge « ❔ Non vérifié » dans les deux profils.
- Les badges « ✂️ Tronquée » et « ⚠️ > 24 Ko » d'une carte du catalogue NAS (règle ou âme `GEMINI.md`) ne disent plus « jamais lus par l'agent » ni « Antigravity le tronque » : le catalogue n'est jamais chargé, et les badges décrivent la coupe qu'Antigravity ferait une fois le fichier déployé. Le badge « ✂️ Tronquée » d'une âme, globale, locale ou du catalogue, dit « fichier entier » au lieu de « frontmatter non compté » : une âme est mesurée sans retrait de frontmatter. Les règles globales et locales gardent leur texte.
- La fixture Claude Code `05-rule-claude-warn-lines.md` du banc d'essai contenait l'expression JavaScript `Array.from({ length: 215 } …` écrite telle quelle, au lieu des 215 lignes attendues : elle ne déclenchait donc pas l'alerte « plus de 200 lignes » qu'elle doit tester. Elle est désormais générée par `test/scenarios/scripts/generate-claude-code-05-warn-lines.js` (229 lignes, environ 4 600 tokens au démarrage du banc), et un test vérifie qu'elle est identique à la sortie du générateur.
- Le banc d'essai restaure la date de dernière écriture exacte de chaque original : elle était arrondie à la milliseconde la plus proche. Les originaux sont désormais sauvegardés et restaurés par copie, et `index.json` note la date tronquée (`date`) ainsi que sa valeur exacte en nanosecondes (`dateNs`).
- `npm run test:deploy-*` et `npm run test:clean` refusent une option inconnue, un argument en trop, une cible inconnue ou une racine invalide avec un message qui nomme l'argument en cause, sans pile d'appels (code de sortie 1).
- Un vrai `CLAUDE.md` ou `GEMINI.md`, ou tout fichier dont le frontmatter porte `scenario_fixture` ou `isScenarioFixture`, n'est plus présenté comme « 🧪 Test Scénario » ni supprimable par la corbeille sans copie dans le catalogue NAS. Une fixture du banc d'essai se reconnaît désormais à son contenu, identique à la fixture déployée ou à sa source, et non plus à son chemin, à son nom ou à un marqueur.

### Limites connues

- Les jauges restent des approximations, comptées avec le découpage o200k d'OpenAI ; elles peuvent différer du panneau Settings d'Antigravity IDE 2.6.0.
- Avec le profil Antigravity IDE 2.6.0, un serveur MCP dont le cache ne contient pas la liste des outils ne compte que son titre (sous-estimation), et les skills intégrés `permissioned-github` et `run-workflow` (87 tokens) sont comptés alors qu'ils étaient absents du prompt lors des tests (surestimation). Leur correction est reportée à un prochain chantier.

## [0.4.0] — 2026-10-22

### Changement d'identifiant

- L'extension est désormais publiée par `divadparad` : son identifiant devient `divadparad.skills-rules-manager` (auparavant `antigravity.skills-rules-manager`). Les réglages et les commandes ne changent pas.
- Si vous aviez installé la 0.3.0, désinstallez-la avant d'installer la 0.4.0 : VS Code les traite comme deux extensions distinctes.

### Ajouts

- Une vue « Découverte & Intégration », **expérimentale et désactivée par défaut** (réglage `antigravity.discovery.enabled`). Elle nécessite un registre compatible, et aucun registre public n'existe à ce jour. Elle propose une recherche fédérée dans vos registres, avec analyse d'intention facultative par Gemini, et le déploiement d'une ressource vers le projet local, le projet global ou le NAS. Elle intègre dès sa sortie des protections contre les dépôts non fiables et le contenu tiers :
  - un registre déclaré par un dépôt n'a accès ni à vos secrets ni à votre réseau local, et il est signalé par un badge « défini par ce dépôt » ;
  - chaque manifeste distant est affiché en lecture seule et son installation doit être confirmée, et sa provenance est consignée dans le fichier installé ;
  - la clé d'API Gemini est transmise dans un en-tête, jamais dans l'adresse des requêtes ;
  - aucun registre n'est interrogé par défaut : vos recherches ne partent que vers les registres que vous configurez ;
  - le déploiement d'un hook vers Antigravity est refusé avec un message explicatif.
- Antigravity : des alertes de taille propres à chaque type de fichier, un panneau « ⏱️ Coûts dynamiques » (règles `glob` empilées par motif, dépassement du budget) et la lecture des fichiers `hooks.json` du projet et du profil global.
- Les skills `wf-*` portent une infobulle dédiée.

### Corrections

- Antigravity : les statuts des règles et le comptage des tokens au démarrage reflètent ce que l'agent charge réellement (IDE 2.5.5).
- Les règles placées dans un sous-dossier (mode Antigravity), qu'Antigravity ne charge jamais, sont signalées « 🚫 Sans effet » et ne peuvent plus être basculées ni supprimées.
- Le chemin du catalogue NAS (`skillsManager.nasPath`) est désormais vide par défaut. Sans chemin, la colonne du catalogue indique « Aucun catalogue configuré », sans message d'erreur. Si votre catalogue se trouvait à l'ancien emplacement par défaut, renseignez ce réglage.
- Les raccourcis en conflit avec VS Code sont retirés : `Ctrl+Shift+G` (`Cmd+Shift+G`), qui remplaçait l'ouverture du contrôle de code source, et `Ctrl+Alt+I` (`Cmd+Alt+I`), qui remplaçait l'ouverture de la vue Chat.
- Le paquet ne contient plus de fichiers de test (`GEMINI.md`, `.scenario-manifest.json`).

### Documentation

- Le guide Antigravity a été réécrit d'après une suite de tests de régression, et le README a été mis à jour, avec une section « Fonctionnalités expérimentales ».
- Un fichier `SECURITY.md` explique comment signaler une faille en privé.

## [0.3.0] — 2026-10-16

Première version publique : prise en charge des profils utilisateurs, suivi des tokens au démarrage, détection des doublons entre les niveaux global et local, alertes du Coach IA et synchronisation avec le catalogue NAS.

[Non publié]: https://github.com/divadparad-gmail/skills-rules-manager/compare/v0.6.1...HEAD
[0.6.1]: https://github.com/divadparad-gmail/skills-rules-manager/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/divadparad-gmail/skills-rules-manager/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/divadparad-gmail/skills-rules-manager/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/divadparad-gmail/skills-rules-manager/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/divadparad-gmail/skills-rules-manager/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/divadparad-gmail/skills-rules-manager/releases/tag/v0.3.0
