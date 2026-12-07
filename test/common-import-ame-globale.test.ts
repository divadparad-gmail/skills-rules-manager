import * as assert from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { test, describe, beforeEach, afterEach, after } from 'node:test';

// Simulation de l'environnement VS Code pour l'exécution des tests unitaires hors VS Code
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Module = require('module');
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request: string, ...args: any[]) {
  if (request === 'vscode') {
    return 'vscode';
  }
  return origResolve.call(this, request, ...args);
};
require.cache['vscode'] = {
  id: 'vscode',
  filename: 'vscode',
  loaded: true,
  exports: {
    window: {
      createOutputChannel: () => ({ appendLine: () => {}, dispose: () => {} }),
      showInformationMessage: () => Promise.resolve(),
      showErrorMessage: () => Promise.resolve(),
      showWarningMessage: () => Promise.resolve(),
    },
    workspace: {
      workspaceFolders: [],
      getConfiguration: () => ({ get: (_key: string, def: any) => def }),
    },
    env: { appName: 'Antigravity IDE' },
    Uri: { file: (f: string) => ({ fsPath: f, scheme: 'file' }) },
    commands: { executeCommand: () => Promise.resolve() },
  },
} as any;

import { ImportOptions, ImportService } from '../src/services/ImportService';
import { ANTIGRAVITY_PROFILES } from '../src/antigravity/behavior';
import { getUserHome } from '../src/utils/paths';
import { ResourceItem, TargetTool, WorkspaceContext } from '../src/types';

/**
 * Import d'une âme du catalogue vers un profil global, et carte retrouvée par le serveur.
 *
 * Les profils globaux sont des dossiers temporaires passés en paramètre. Par sécurité, le dossier
 * personnel (`USERPROFILE`, `HOME`) est aussi redirigé vers un dossier temporaire « garde » : un
 * import qui ignorerait le paramètre écrirait là, jamais dans le vrai profil, et chaque test vérifie
 * que la garde reste vide.
 */

interface Apercu {
  name: string;
  source: string;
  content: string;
}

/** Relecture simulée : enregistre l'aperçu et la confirmation, et répond selon `accepter`. */
function relectureSimulee(accepter: boolean) {
  const apercus: Apercu[] = [];
  const confirmations: string[] = [];
  return {
    apercus,
    confirmations,
    port: {
      showContent: async (apercu: Apercu) => {
        apercus.push(apercu);
      },
      confirmInstall: async (message: string, detail: string) => {
        confirmations.push(`${message}\n${detail}`);
        return accepter;
      },
    },
  };
}

function listerFichiers(dossier: string): string[] {
  if (!fs.existsSync(dossier)) return [];
  return fs
    .readdirSync(dossier, { recursive: true, withFileTypes: true })
    .filter((entree) => entree.isFile())
    .map((entree) => path.relative(dossier, path.join(entree.parentPath, entree.name)));
}

const envOrigine = { USERPROFILE: process.env.USERPROFILE, HOME: process.env.HOME };
const HORLOGE = new Date(2026, 11, 6, 10, 30, 0);
const HORODATAGE = '20261206-103000';

let racine = '';
let garde = '';
let catalogue = '';
let profilAntigravity = '';
let profilClaude = '';
let projet = '';

beforeEach(() => {
  racine = fs.mkdtempSync(path.join(os.tmpdir(), 'srm-import-ame-'));
  garde = path.join(racine, 'garde');
  catalogue = path.join(racine, 'catalogue');
  profilAntigravity = path.join(racine, 'profil', '.gemini', 'config');
  profilClaude = path.join(racine, 'profil', '.claude');
  projet = path.join(racine, 'projet');
  for (const dossier of [garde, catalogue, projet]) fs.mkdirSync(dossier, { recursive: true });
  process.env.USERPROFILE = garde;
  process.env.HOME = garde;
  // Aucun import n'est lancé si la redirection du dossier personnel a échoué
  assert.strictEqual(getUserHome(), garde, 'Le dossier personnel doit être redirigé vers la garde');
});

afterEach(() => {
  fs.rmSync(racine, { recursive: true, force: true });
});

after(() => {
  for (const [cle, valeur] of Object.entries(envOrigine)) {
    if (valeur === undefined) delete process.env[cle];
    else process.env[cle] = valeur;
  }
});

function options(extra: Partial<ImportOptions> = {}): ImportOptions {
  return { globalAntigravityPath: profilAntigravity, globalClaudePath: profilClaude, now: () => HORLOGE, ...extra };
}

function espaceDeTravail(tool: TargetTool): WorkspaceContext {
  return { hasWorkspace: true, workspacePath: projet, tool, agentsDir: '.agents', claudeDir: null, hasClaudeMd: false };
}

function carte(champs: Pick<ResourceItem, 'id' | 'type' | 'scope' | 'path' | 'targetTool'>): ResourceItem {
  return { name: champs.id, description: '', enabled: true, isFolder: champs.type === 'skill', ...champs };
}

function verifierGardeVide(): void {
  assert.deepStrictEqual(listerFichiers(garde), [], 'Rien ne doit être écrit dans le profil par défaut');
}

const AMES = [
  { tool: 'antigravity' as TargetTool, fichier: 'GEMINI.md', sousDossier: '.gemini', cible: () => path.join(path.dirname(profilAntigravity), 'GEMINI.md') },
  { tool: 'claude-code' as TargetTool, fichier: 'CLAUDE.md', sousDossier: '.claude', cible: () => path.join(profilClaude, 'CLAUDE.md') },
];

for (const ame of AMES) {
  describe(`Suite de Tests : import de l'âme ${ame.fichier} du catalogue vers le profil global`, () => {
    const CONTENU = `# Âme du catalogue (${ame.fichier})\r\nPremière consigne.\nDeuxième consigne, accentuée : é à ç.\n`;
    const ANCIEN = `# Ancienne âme globale (${ame.fichier})\n`;

    function preparerSource(): ResourceItem {
      const source = path.join(catalogue, 'backup_cerveau_ia', ame.sousDossier, ame.fichier);
      fs.mkdirSync(path.dirname(source), { recursive: true });
      fs.writeFileSync(source, CONTENU, 'utf8');
      return carte({ id: ame.fichier, type: 'soul', scope: 'nas', path: source, targetTool: ame.tool });
    }

    test('1. Refus à la relecture : le contenu intégral est montré, puis rien n’est écrit et la cible reste inchangée', async () => {
      const item = preparerSource();
      fs.mkdirSync(path.dirname(ame.cible()), { recursive: true });
      fs.writeFileSync(ame.cible(), ANCIEN, 'utf8');
      const relecture = relectureSimulee(false);

      const res = await ImportService.importResource(item, 'global', espaceDeTravail(ame.tool), options({ knownItems: [item], soulReview: relecture.port }));

      assert.strictEqual(relecture.apercus.length, 1, 'Le contenu doit être montré avant toute écriture');
      assert.strictEqual(relecture.apercus[0].content, CONTENU, 'Le contenu montré doit être intégral');
      assert.strictEqual(relecture.confirmations.length, 1, 'Une confirmation explicite doit être demandée');
      assert.strictEqual(res.success, false, 'Un refus ne doit pas être présenté comme un succès');
      assert.strictEqual(fs.readFileSync(ame.cible(), 'utf8'), ANCIEN, 'La cible doit rester inchangée');
      assert.deepStrictEqual(listerFichiers(path.dirname(ame.cible())), [ame.fichier], 'Aucun autre fichier ne doit être créé');
      verifierGardeVide();
    });

    test('2. Accord, cible absente : la confirmation cite le nom, la source, la cible et « crée », puis le fichier est créé', async () => {
      const item = preparerSource();
      const relecture = relectureSimulee(true);

      const res = await ImportService.importResource(item, 'global', espaceDeTravail(ame.tool), options({ knownItems: [item], soulReview: relecture.port }));

      assert.strictEqual(res.success, true, res.error);
      assert.strictEqual(relecture.apercus.length, 1, 'Le contenu doit être montré avant toute écriture');
      assert.strictEqual(relecture.apercus[0].content, CONTENU, 'Le contenu montré doit être intégral');
      const texte = relecture.confirmations[0] ?? '';
      for (const attendu of [ame.fichier, item.path, ame.cible(), 'crée']) {
        assert.ok(texte.includes(attendu), `La confirmation doit citer « ${attendu} »`);
      }
      assert.strictEqual(fs.readFileSync(ame.cible(), 'utf8'), CONTENU, 'Le fichier doit être créé avec le contenu de la source');
      assert.deepStrictEqual(listerFichiers(path.dirname(ame.cible())), [ame.fichier], 'Aucune sauvegarde sans ancien fichier');
      verifierGardeVide();
    });

    test('3. Accord, cible existante : l’ancien contenu est sauvegardé (nom horodaté en .bak), puis remplacé', async () => {
      const item = preparerSource();
      fs.mkdirSync(path.dirname(ame.cible()), { recursive: true });
      fs.writeFileSync(ame.cible(), ANCIEN, 'utf8');
      const relecture = relectureSimulee(true);

      const res = await ImportService.importResource(item, 'global', espaceDeTravail(ame.tool), options({ knownItems: [item], soulReview: relecture.port }));

      assert.strictEqual(res.success, true, res.error);
      const sauvegarde = path.join(path.dirname(ame.cible()), `${ame.fichier}.${HORODATAGE}.bak`);
      const texte = relecture.confirmations[0] ?? '';
      for (const attendu of [ame.cible(), 'remplace', path.basename(sauvegarde)]) {
        assert.ok(texte.includes(attendu), `La confirmation doit citer « ${attendu} »`);
      }
      assert.ok(fs.existsSync(sauvegarde), `La sauvegarde ${path.basename(sauvegarde)} doit exister`);
      assert.strictEqual(fs.readFileSync(sauvegarde, 'utf8'), ANCIEN, 'La sauvegarde doit contenir l’ancien contenu');
      assert.strictEqual(fs.readFileSync(ame.cible(), 'utf8'), CONTENU, 'La cible doit contenir le nouveau contenu');
      verifierGardeVide();
    });

    test('4. Chemin source différent de la carte connue du serveur : refus avant la relecture, rien n’est écrit', async () => {
      const item = preparerSource();
      const autre = path.join(racine, 'ailleurs', ame.fichier);
      fs.mkdirSync(path.dirname(autre), { recursive: true });
      fs.writeFileSync(autre, '# Autre contenu\n', 'utf8');
      const relecture = relectureSimulee(true);

      const res = await ImportService.importResource({ ...item, path: autre }, 'global', espaceDeTravail(ame.tool), options({ knownItems: [item], soulReview: relecture.port }));

      assert.strictEqual(res.success, false, 'La demande doit être refusée');
      assert.strictEqual(relecture.apercus.length, 0, 'Rien ne doit être proposé à la relecture');
      assert.ok(!fs.existsSync(ame.cible()), 'La cible ne doit pas être créée');
      verifierGardeVide();
    });
  });
}

describe('Suite de Tests : carte retrouvée par le serveur pour les autres imports', () => {
  function preparerSkill(): ResourceItem {
    const dossier = path.join(catalogue, 'skills', 'mon-skill');
    fs.mkdirSync(dossier, { recursive: true });
    fs.writeFileSync(path.join(dossier, 'SKILL.md'), '---\nname: mon-skill\ndescription: Skill du catalogue.\n---\nCorps.\n', 'utf8');
    return carte({ id: 'mon-skill', type: 'skill', scope: 'nas', path: dossier, targetTool: 'antigravity' });
  }

  function preparerAutreDossier(): string {
    const dossier = path.join(racine, 'ailleurs', 'mon-skill');
    fs.mkdirSync(dossier, { recursive: true });
    fs.writeFileSync(path.join(dossier, 'SKILL.md'), '---\nname: mon-skill\ndescription: Autre.\n---\nAutre corps.\n', 'utf8');
    return dossier;
  }

  test('5. Skill vers le Global : un chemin source différent de la carte connue est refusé, rien n’est écrit', async () => {
    const item = preparerSkill();
    const autre = preparerAutreDossier();

    const res = await ImportService.importResource({ ...item, path: autre }, 'global', espaceDeTravail('antigravity'), options({ knownItems: [item] }));

    assert.strictEqual(res.success, false, 'La demande doit être refusée');
    assert.ok(!fs.existsSync(path.join(profilAntigravity, 'skills', 'mon-skill')), 'Le skill ne doit pas être écrit');
    verifierGardeVide();
  });

  test('6. Skill vers le Local (Claude Code) : une carte inconnue du serveur est refusée, rien n’est écrit', async () => {
    const item = preparerSkill();
    const autre = preparerAutreDossier();
    const demande = { ...item, id: 'skill-inconnu', path: autre, targetTool: 'claude-code' as TargetTool };

    const res = await ImportService.importResource(demande, 'local', espaceDeTravail('claude-code'), options({ knownItems: [item] }));

    assert.strictEqual(res.success, false, 'La demande doit être refusée');
    assert.deepStrictEqual(listerFichiers(projet), [], 'Rien ne doit être écrit dans le projet');
    verifierGardeVide();
  });

  test('7. Témoin : un skill qui correspond à la carte connue est importé vers le Global passé en paramètre', async () => {
    const item = preparerSkill();

    const res = await ImportService.importResource({ ...item }, 'global', espaceDeTravail('antigravity'), options({ knownItems: [item] }));

    assert.strictEqual(res.success, true, res.error);
    assert.ok(fs.existsSync(path.join(profilAntigravity, 'skills', 'mon-skill', 'SKILL.md')), 'Le skill doit être écrit dans le Global passé en paramètre');
    verifierGardeVide();
  });

  test('8. Âme vers le Global sans relecture disponible : refus, rien n’est écrit', async () => {
    const source = path.join(catalogue, 'backup_cerveau_ia', '.gemini', 'GEMINI.md');
    fs.mkdirSync(path.dirname(source), { recursive: true });
    fs.writeFileSync(source, '# Âme\n', 'utf8');
    const item = carte({ id: 'GEMINI.md', type: 'soul', scope: 'nas', path: source, targetTool: 'antigravity' });

    const res = await ImportService.importResource(item, 'global', espaceDeTravail('antigravity'), options({ knownItems: [item] }));

    assert.strictEqual(res.success, false, 'Sans relecture, l’âme ne doit pas être écrite');
    assert.ok(!fs.existsSync(path.join(path.dirname(profilAntigravity), 'GEMINI.md')), 'La cible ne doit pas être créée');
    verifierGardeVide();
  });
});

/**
 * Règles, workflows et skills : la carte demandée par la page est retrouvée parmi les cartes connues
 * du serveur, vers le Global comme vers le Local (Antigravity et Claude Code). Chaque cas a un refus,
 * avec un critère de correspondance différent (chemin, identifiant, portée ou type), et un témoin.
 */
describe('Suite de Tests : carte retrouvée par le serveur pour les règles, les workflows et le Local', () => {
  type Critere = 'chemin' | 'identifiant' | 'portee' | 'type';
  type Cas = {
    numero: number;
    type: 'rule' | 'workflow' | 'skill';
    destination: 'global' | 'local';
    tool: TargetTool;
    critere: Critere;
    /** Fichier écrit par un import réussi, relatif à la racine du test. */
    cible: () => string;
  };

  const MARQUE = 'MARQUE-CARTE-CONNUE';
  const libelles: Record<Cas['type'], string> = { rule: 'Règle', workflow: 'Workflow', skill: 'Skill' };
  const destinations = (c: Cas) =>
    c.destination === 'global' ? 'le Global' : `le Local (${c.tool === 'antigravity' ? 'Antigravity' : 'Claude Code'})`;
  const raisons: Record<Critere, string> = {
    chemin: 'un chemin source différent de celui de la carte connue',
    identifiant: 'un identifiant inconnu du serveur',
    portee: 'une portée différente de celle de la carte connue',
    type: 'un type différent de celui de la carte connue',
  };

  const CAS: Cas[] = [
    { numero: 9, type: 'rule', destination: 'global', tool: 'antigravity', critere: 'chemin', cible: () => path.join(profilAntigravity, 'rules', 'ma-regle.md') },
    { numero: 11, type: 'rule', destination: 'local', tool: 'antigravity', critere: 'identifiant', cible: () => path.join(projet, '.agents', 'rules', 'ma-regle.md') },
    { numero: 13, type: 'rule', destination: 'local', tool: 'claude-code', critere: 'portee', cible: () => path.join(projet, '.claude', 'rules', 'ma-regle.md') },
    { numero: 15, type: 'workflow', destination: 'global', tool: 'antigravity', critere: 'type', cible: () => path.join(profilAntigravity, 'skills', 'wf-mon-flux', 'SKILL.md') },
    { numero: 17, type: 'workflow', destination: 'local', tool: 'antigravity', critere: 'chemin', cible: () => path.join(projet, '.agents', 'skills', 'wf-mon-flux', 'SKILL.md') },
    { numero: 19, type: 'workflow', destination: 'local', tool: 'claude-code', critere: 'identifiant', cible: () => path.join(projet, '.claude', 'skills', 'wf-mon-flux', 'SKILL.md') },
    { numero: 21, type: 'skill', destination: 'local', tool: 'antigravity', critere: 'portee', cible: () => path.join(projet, '.agents', 'skills', 'mon-skill', 'SKILL.md') },
    { numero: 23, type: 'skill', destination: 'local', tool: 'claude-code', critere: 'type', cible: () => path.join(projet, '.claude', 'skills', 'mon-skill', 'SKILL.md') },
  ];

  /** Crée la ressource du catalogue (ou sa copie « ailleurs ») et renvoie son chemin. */
  function ecrireRessource(type: Cas['type'], dossierParent: string, contenu: string): string {
    if (type === 'rule') {
      const fichier = path.join(dossierParent, 'rules', 'ma-regle.md');
      fs.mkdirSync(path.dirname(fichier), { recursive: true });
      fs.writeFileSync(fichier, `---\ntrigger: always_on\n---\n${contenu}\n`, 'utf8');
      return fichier;
    }
    const id = type === 'workflow' ? 'wf-mon-flux' : 'mon-skill';
    const dossier = path.join(dossierParent, 'skills', id);
    fs.mkdirSync(dossier, { recursive: true });
    fs.writeFileSync(path.join(dossier, 'SKILL.md'), `---\nname: ${id}\ndescription: Ressource du catalogue.\n---\n${contenu}\n`, 'utf8');
    return dossier;
  }

  function carteConnue(c: Cas): ResourceItem {
    const chemin = ecrireRessource(c.type, catalogue, MARQUE);
    const id = c.type === 'rule' ? 'ma-regle.md' : c.type === 'workflow' ? 'wf-mon-flux' : 'mon-skill';
    return carte({ id, type: c.type, scope: 'nas', path: chemin, targetTool: c.tool });
  }

  /** Demande qui ne diffère de la carte connue que par le critère du cas. */
  function demandeDifferente(c: Cas, connue: ResourceItem): ResourceItem {
    switch (c.critere) {
      case 'chemin':
        return { ...connue, path: ecrireRessource(c.type, path.join(racine, 'ailleurs'), 'AUTRE-CONTENU') };
      case 'identifiant':
        return { ...connue, id: `${connue.id}-inconnu` };
      case 'portee':
        return { ...connue, scope: 'global' };
      case 'type':
        return { ...connue, type: connue.type === 'skill' ? 'workflow' : 'skill' };
    }
  }

  const optionsCas = (connue: ResourceItem) => options({ knownItems: [connue], antigravityProfile: ANTIGRAVITY_PROFILES['2.6.0'] });

  for (const c of CAS) {
    test(`${c.numero}. ${libelles[c.type]} vers ${destinations(c)} : une demande avec ${raisons[c.critere]} est refusée, rien n’est écrit`, async () => {
      const connue = carteConnue(c);

      const res = await ImportService.importResource(demandeDifferente(c, connue), c.destination, espaceDeTravail(c.tool), optionsCas(connue));

      assert.strictEqual(res.success, false, 'La demande doit être refusée');
      assert.match(res.error ?? '', /ne correspond à aucune ressource chargée/, 'Le refus doit venir de la carte connue');
      assert.deepStrictEqual(listerFichiers(projet), [], 'Rien ne doit être écrit dans le projet');
      assert.deepStrictEqual(listerFichiers(path.join(racine, 'profil')), [], 'Rien ne doit être écrit dans le profil global');
      verifierGardeVide();
    });

    test(`${c.numero + 1}. Témoin : ${libelles[c.type]} vers ${destinations(c)} : une demande qui correspond à la carte connue est importée`, async () => {
      const connue = carteConnue(c);

      const res = await ImportService.importResource({ ...connue }, c.destination, espaceDeTravail(c.tool), optionsCas(connue));

      assert.strictEqual(res.success, true, res.error);
      assert.ok(fs.existsSync(c.cible()), `Le fichier doit être écrit : ${path.relative(racine, c.cible())}`);
      assert.ok(fs.readFileSync(c.cible(), 'utf8').includes(MARQUE), 'Le contenu écrit doit être celui de la carte connue');
      verifierGardeVide();
    });
  }
});
