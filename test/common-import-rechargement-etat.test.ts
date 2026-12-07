// Import depuis la page : la carte demandée est retrouvée dans l'état chargé par StateManager.
//
// StateManager.importResource passe à ImportService les cartes de l'état en cache. Si la carte demandée
// n'y figure pas, l'état est rechargé une fois (loadFullState(true)) avant de décider. Le chargement
// réel de l'état est remplacé par un faux qui note chaque appel : aucun dossier du poste n'est lu.
//
// Par sécurité, le dossier personnel (USERPROFILE, HOME) est redirigé vers un dossier temporaire
// « garde », qui doit rester vide. Le projet ouvert est un autre dossier temporaire.
import * as assert from 'node:assert';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test, describe, beforeEach, afterEach, after } from 'node:test';

const RACINE = fs.mkdtempSync(path.join(os.tmpdir(), 'srm-import-etat-'));
const PROJET = path.join(RACINE, 'projet');
const GARDE = path.join(RACINE, 'garde');
const CATALOGUE = path.join(RACINE, 'catalogue');

const messagesErreur: string[] = [];

// --- Faux module vscode ---
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Module = require('module');
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request: string, ...args: any[]) {
  if (request === 'vscode') return 'vscode';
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
      showErrorMessage: (m: string) => { messagesErreur.push(m); return Promise.resolve(); },
      // Une âme passerait par la relecture : elle serait annulée (aucune âme n'est importée ici)
      showWarningMessage: () => Promise.resolve(undefined),
    },
    workspace: {
      workspaceFolders: [{ uri: { fsPath: PROJET } }],
      getConfiguration: () => ({ get: (_key: string, def: any) => def, inspect: () => undefined }),
    },
    env: { appName: 'Visual Studio Code' },
    Uri: { file: (f: string) => ({ fsPath: f, scheme: 'file' }) },
    commands: { executeCommand: () => Promise.resolve() },
  },
} as any;

import { StateManager } from '../src/services/StateManager';
import { WorkspaceDetector } from '../src/services/WorkspaceDetector';
import { getUserHome } from '../src/utils/paths';
import { ResourceItem } from '../src/types';

function listerFichiers(dossier: string): string[] {
  if (!fs.existsSync(dossier)) return [];
  return fs
    .readdirSync(dossier, { recursive: true, withFileTypes: true })
    .filter((entree) => entree.isFile())
    .map((entree) => path.relative(dossier, path.join(entree.parentPath, entree.name)));
}

const envOrigine = { USERPROFILE: process.env.USERPROFILE, HOME: process.env.HOME };
const chargementOrigine = StateManager.loadFullState;

/** Appels du faux chargement : la valeur de forceFresh, dans l'ordre. */
let appels: boolean[] = [];

/** Remplace le chargement de l'état : `enCache` sans forceFresh, `recharge` avec. */
function simulerEtat(enCache: ResourceItem[], recharge: ResourceItem[]): void {
  const etat = (cartes: ResourceItem[]) => ({ nasResources: cartes, globalResources: [], localResources: [] });
  (StateManager as any).loadFullState = async (forceFresh = false) => {
    appels.push(forceFresh);
    return etat(forceFresh ? recharge : enCache);
  };
}

function skillDuCatalogue(): ResourceItem {
  const dossier = path.join(CATALOGUE, 'skills', 'mon-skill');
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(path.join(dossier, 'SKILL.md'), '---\nname: mon-skill\ndescription: Skill du catalogue.\n---\nMARQUE-ETAT\n', 'utf8');
  return { id: 'mon-skill', name: 'mon-skill', description: '', type: 'skill', scope: 'nas', enabled: true, isFolder: true, path: dossier, targetTool: 'claude-code' };
}

const CIBLE = () => path.join(PROJET, '.claude', 'skills', 'mon-skill', 'SKILL.md');

beforeEach(() => {
  for (const dossier of [PROJET, GARDE, CATALOGUE]) {
    fs.rmSync(dossier, { recursive: true, force: true });
    fs.mkdirSync(dossier, { recursive: true });
  }
  process.env.USERPROFILE = GARDE;
  process.env.HOME = GARDE;
  // Aucun import n'est lancé si la redirection du dossier personnel a échoué
  assert.strictEqual(getUserHome(), GARDE, 'Le dossier personnel doit être redirigé vers la garde');
  WorkspaceDetector.setOverriddenTool('claude-code');
  appels = [];
  messagesErreur.length = 0;
});

afterEach(() => {
  (StateManager as any).loadFullState = chargementOrigine;
  WorkspaceDetector.setOverriddenTool(null);
  assert.deepStrictEqual(listerFichiers(GARDE), [], 'Rien ne doit être écrit dans le profil par défaut');
});

after(() => {
  for (const [cle, valeur] of Object.entries(envOrigine)) {
    if (valeur === undefined) delete process.env[cle];
    else process.env[cle] = valeur;
  }
  fs.rmSync(RACINE, { recursive: true, force: true });
});

describe('Suite de Tests : StateManager.importResource retrouve la carte dans l’état chargé', () => {
  test('1. Carte présente dans le cache : import sans rechargement préalable de l’état', async () => {
    const item = skillDuCatalogue();
    simulerEtat([item], []);

    const res = await StateManager.importResource({ ...item }, 'local');

    assert.strictEqual(res.success, true, res.error);
    assert.ok(fs.readFileSync(CIBLE(), 'utf8').includes('MARQUE-ETAT'), 'Le skill doit être écrit dans le projet');
    // Lecture du cache, puis seulement le rechargement qui suit tout import
    assert.deepStrictEqual(appels, [false, true], 'L’état ne doit être rechargé qu’après l’import');
  });

  test('2. Carte absente du cache mais présente après rechargement : l’état est rechargé, puis l’import réussit', async () => {
    const item = skillDuCatalogue();
    simulerEtat([], [item]);

    const res = await StateManager.importResource({ ...item }, 'local');

    assert.strictEqual(res.success, true, res.error);
    assert.ok(fs.readFileSync(CIBLE(), 'utf8').includes('MARQUE-ETAT'), 'Le skill doit être écrit dans le projet');
    assert.deepStrictEqual(appels, [false, true, true], 'Cache, rechargement avant l’import, puis rechargement final');
  });

  test('3. Carte absente du cache et de l’état rechargé : refus, rien n’est écrit', async () => {
    const item = skillDuCatalogue();
    simulerEtat([], []);

    const res = await StateManager.importResource({ ...item }, 'local');

    assert.strictEqual(res.success, false, 'La demande doit être refusée');
    assert.match(res.error ?? '', /ne correspond à aucune ressource chargée/, 'Le refus doit venir de la carte connue');
    assert.strictEqual(messagesErreur.length, 1, 'Un message d’erreur doit être affiché');
    assert.deepStrictEqual(listerFichiers(PROJET), [], 'Rien ne doit être écrit dans le projet');
    assert.deepStrictEqual(appels, [false, true, true], 'Le rechargement doit avoir été tenté avant le refus');
  });

  test('4. Carte du cache avec un autre chemin, corrigée par le rechargement : c’est la carte rechargée qui fait foi', async () => {
    const item = skillDuCatalogue();
    const ancienne = { ...item, path: path.join(CATALOGUE, 'skills', 'ancien-chemin') };
    simulerEtat([ancienne], [item]);

    const res = await StateManager.importResource({ ...item }, 'local');

    assert.strictEqual(res.success, true, res.error);
    assert.ok(fs.readFileSync(CIBLE(), 'utf8').includes('MARQUE-ETAT'), 'Le skill doit être écrit depuis le chemin de la carte rechargée');
    assert.deepStrictEqual(appels, [false, true, true], 'Une carte du cache qui ne correspond pas entraîne un rechargement');
  });
});
