import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { ResourceItem, WorkspaceContext } from '../types';
import { getEffectiveGlobalAntigravityPath, getEffectiveGlobalClaudePath } from '../utils/paths';
import { ensureAntigravityTrigger } from '../utils/antigravityRules';
import { resolveActiveAntigravityProfile } from '../antigravity/behaviorProfile';
import { AntigravityBehaviorProfile } from '../antigravity/behavior';

/** Aperçu d'une âme proposé à la relecture. */
export interface SoulPreview {
  /** Nom du fichier, par exemple GEMINI.md. */
  name: string;
  /** Chemin du fichier source dans le catalogue. */
  source: string;
  /** Contenu intégral : exactement ce qui sera écrit. */
  content: string;
}

/**
 * Relecture d'une âme avant son écriture dans un profil global (règle de sécurité 06, « barrière
 * humaine ») : le contenu intégral est montré en lecture seule, puis « Installer / Annuler ».
 */
export interface SoulReviewPort {
  showContent(preview: SoulPreview): Promise<void>;
  /** Fenêtre modale « Installer / Annuler » ; vrai si l'utilisateur installe. */
  confirmInstall(message: string, detail: string): Promise<boolean>;
}

/** Options de l'import ; chaque port est injectable pour les tests. */
export interface ImportOptions {
  /** Profil d'Antigravity ; par défaut, le profil actif. */
  antigravityProfile?: AntigravityBehaviorProfile;
  /**
   * Cartes connues du serveur. Fournies, elles font foi : la carte demandée y est retrouvée par son
   * identifiant, sa portée, son type et son chemin, et c'est la carte connue qui est importée.
   */
  knownItems?: readonly ResourceItem[];
  /** Dossier global d'Antigravity ; par défaut, celui des réglages. */
  globalAntigravityPath?: string;
  /** Dossier global de Claude Code ; par défaut, celui des réglages. */
  globalClaudePath?: string;
  /** Relecture d'une âme avant son écriture dans un profil global ; sans elle, l'écriture est refusée. */
  soulReview?: SoulReviewPort;
  /** Horloge injectable, pour le nom de la sauvegarde. */
  now?: () => Date;
}

export interface ImportResult {
  success: boolean;
  targetPath?: string;
  error?: string;
  notice?: string;
  /** Vrai si l'utilisateur a annulé à la relecture : rien n'a été écrit. */
  cancelled?: boolean;
}

export class ImportService {
  /**
   * Importe une ressource (depuis le NAS ou Global) vers Global ou Local. Le profil d'Antigravity
   * (conversion des `paths:` d'une règle, D-6) est celui de `options`, sinon le profil actif.
   */
  public static async importResource(
    item: ResourceItem,
    destinationScope: 'global' | 'local',
    workspace: WorkspaceContext,
    options: ImportOptions = {}
  ): Promise<ImportResult> {
    try {
      const resolved = options.knownItems ? this.resolveKnownItem(item, options.knownItems) : item;
      if (destinationScope === 'global') {
        return await this.importToGlobal(resolved, options);
      } else {
        return await this.importToLocal(resolved, workspace, options);
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return {
        success: false,
        error: errorMsg,
      };
    }
  }

  /** Carte connue du serveur qui correspond à la demande (identifiant, portée, type et chemin). */
  public static findKnownItem(requested: ResourceItem, knownItems: readonly ResourceItem[]): ResourceItem | undefined {
    return knownItems.find(
      (known) =>
        known.id === requested.id &&
        known.scope === requested.scope &&
        known.type === requested.type &&
        known.path === requested.path
    );
  }

  /**
   * Retrouve la carte demandée par la page parmi les cartes connues du serveur. Une demande sans
   * carte connue correspondante est refusée : seul le chemin de la carte connue est utilisé.
   */
  private static resolveKnownItem(requested: ResourceItem, knownItems: readonly ResourceItem[]): ResourceItem {
    const known = this.findKnownItem(requested, knownItems);
    if (!known) {
      throw new Error(
        `« ${requested.name || requested.id} » ne correspond à aucune ressource chargée : actualisez la vue, puis réessayez.`
      );
    }
    return known;
  }

  /**
   * Import vers la configuration globale PC
   */
  private static async importToGlobal(
    item: ResourceItem,
    options: ImportOptions = {}
  ): Promise<ImportResult> {
    const globalPath = options.globalAntigravityPath ?? getEffectiveGlobalAntigravityPath();

    if (item.type === 'soul') {
      const targetFile =
        item.targetTool === 'claude-code'
          ? path.join(options.globalClaudePath ?? getEffectiveGlobalClaudePath(), 'CLAUDE.md')
          : path.join(path.dirname(globalPath), 'GEMINI.md');

      return await this.importSoulToGlobal(item, targetFile, options);
    }

    if (item.type === 'skill' || item.type === 'workflow') {
      const targetDir = path.join(globalPath, 'skills', item.id);
      if (fs.existsSync(targetDir)) {
        const activeSkill = path.join(targetDir, 'SKILL.md');
        const disabledSkill = path.join(targetDir, 'SKILL.md.disabled');
        if (fs.existsSync(activeSkill) || fs.existsSync(disabledSkill)) {
          const status = fs.existsSync(activeSkill) ? 'active' : 'désactivée';
          throw new Error(`La compétence "${item.name || item.id}" existe déjà dans la configuration globale (${status}).`);
        }
      }

      await fs.promises.mkdir(targetDir, { recursive: true });
      await fs.promises.cp(item.path, targetDir, { recursive: true });

      // S'assurer que le skill importé est activé par défaut
      const disabledSkillFile = path.join(targetDir, 'SKILL.md.disabled');
      const activeSkillFile = path.join(targetDir, 'SKILL.md');
      if (fs.existsSync(disabledSkillFile) && !fs.existsSync(activeSkillFile)) {
        await fs.promises.rename(disabledSkillFile, activeSkillFile);
      }

      return { success: true, targetPath: targetDir };
    } else {
      // Règle
      const rulesDir = path.join(globalPath, 'rules');
      await fs.promises.mkdir(rulesDir, { recursive: true });
      const cleanId = item.id.replace(/\.disabled$/, '').replace(/\.md$/, '');
      const activeFile = path.join(rulesDir, `${cleanId}.md`);
      const disabledFile = path.join(rulesDir, `${cleanId}.md.disabled`);

      if (fs.existsSync(activeFile) || fs.existsSync(disabledFile)) {
        const status = fs.existsSync(activeFile) ? 'active' : 'désactivée';
        throw new Error(`La règle "${item.name || cleanId}" existe déjà dans la configuration globale (${status}).`);
      }

      const targetFile = activeFile;
      const notice = await this.copyRuleForAntigravity(item.path, targetFile, options);

      return { success: true, targetPath: targetFile, notice };
    }
  }

  /**
   * Âme vers un profil global : relecture obligatoire (contenu intégral en lecture seule, puis
   * « Installer / Annuler »), sauvegarde de l'ancien fichier, puis écriture de ce qui a été montré.
   */
  private static async importSoulToGlobal(
    item: ResourceItem,
    targetFile: string,
    options: ImportOptions
  ): Promise<ImportResult> {
    if (!path.isAbsolute(targetFile)) {
      throw new Error('Le dossier du profil global est introuvable : vérifiez les réglages de chemins.');
    }
    if (!options.soulReview) {
      throw new Error("La relecture de l'âme n'est pas disponible : rien n'a été écrit.");
    }

    // Le fichier source n'est lu qu'une fois : ce qui est montré est exactement ce qui sera écrit
    const content = await fs.promises.readFile(item.path);
    const name = item.name || path.basename(targetFile);
    const plannedBackup = fs.existsSync(targetFile) ? this.soulBackupPath(targetFile, options.now) : undefined;

    await options.soulReview.showContent({ name, source: item.path, content: content.toString('utf8') });
    const detail = [
      `Source : ${item.path}`,
      `Cible : ${targetFile}`,
      plannedBackup
        ? `Action : remplace le fichier existant ; l'ancien contenu sera sauvegardé dans ${path.basename(plannedBackup)}, à côté de la cible.`
        : 'Action : crée le fichier.',
      '',
      "Ce fichier sera lu comme instruction par votre agent, dans tous vos projets. Relisez le contenu affiché dans l'éditeur avant de l'installer.",
    ].join('\n');
    const confirmed = await options.soulReview.confirmInstall(`Installer l'âme « ${name} » depuis le catalogue ?`, detail);
    if (!confirmed) {
      return { success: false, cancelled: true, error: "Import annulé à la relecture : rien n'a été écrit." };
    }

    await fs.promises.mkdir(path.dirname(targetFile), { recursive: true });
    let backup: string | undefined;
    if (fs.existsSync(targetFile)) {
      backup = plannedBackup && !fs.existsSync(plannedBackup) ? plannedBackup : this.soulBackupPath(targetFile, options.now);
      await fs.promises.copyFile(targetFile, backup, fs.constants.COPYFILE_EXCL);
    }
    await fs.promises.writeFile(targetFile, content);

    return {
      success: true,
      targetPath: targetFile,
      ...(backup ? { notice: `L'ancienne âme a été sauvegardée dans ${backup}.` } : {}),
    };
  }

  /**
   * Sauvegarde de l'ancienne âme, à côté de la cible : `<nom>.<AAAAMMJJ-HHMMSS>.bak`. Ni Antigravity
   * (âmes globales : liste fermée de noms, `GLOBAL_SOUL_FILES`) ni Claude Code (`CLAUDE.md` et
   * `rules/*.md`) ne chargent un tel fichier.
   */
  private static soulBackupPath(targetFile: string, now: () => Date = () => new Date()): string {
    const date = now();
    const two = (n: number) => String(n).padStart(2, '0');
    const stamp =
      `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}` +
      `-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}`;
    let candidate = `${targetFile}.${stamp}.bak`;
    for (let index = 2; fs.existsSync(candidate); index++) {
      candidate = `${targetFile}.${stamp}-${index}.bak`;
    }
    return candidate;
  }

  /**
   * Import vers le projet local actif
   */
  private static async importToLocal(
    item: ResourceItem,
    workspace: WorkspaceContext,
    options: ImportOptions = {}
  ): Promise<{ success: boolean; targetPath: string; notice?: string }> {
    if (!workspace.hasWorkspace || !workspace.workspacePath) {
      throw new Error('Aucun espace de travail ouvert pour importer en local.');
    }

    const rootPath = workspace.workspacePath;

    if (workspace.tool === 'claude-code') {
      return await this.importToClaudeLocal(item, rootPath);
    } else {
      return await this.importToAntigravityLocal(item, rootPath, workspace.agentsDir || '.agents', options);
    }
  }

  /**
   * Import vers le projet Antigravity (.agents/)
   */
  private static async importToAntigravityLocal(
    item: ResourceItem,
    workspaceRoot: string,
    agentsDirName: string,
    options: ImportOptions = {}
  ): Promise<{ success: boolean; targetPath: string; notice?: string }> {
    if (item.type === 'soul') {
      const targetFile = path.join(workspaceRoot, 'GEMINI.md');
      if (fs.existsSync(targetFile)) {
        throw new Error('L\'Âme locale GEMINI.md existe déjà dans le projet.');
      }
      await fs.promises.copyFile(item.path, targetFile);
      return { success: true, targetPath: targetFile };
    }

    const agentsDir = path.join(workspaceRoot, agentsDirName);

    if (item.type === 'skill' || item.type === 'workflow') {
      const targetDir = path.join(agentsDir, 'skills', item.id);
      if (fs.existsSync(targetDir)) {
        const activeSkill = path.join(targetDir, 'SKILL.md');
        const disabledSkill = path.join(targetDir, 'SKILL.md.disabled');
        if (fs.existsSync(activeSkill) || fs.existsSync(disabledSkill)) {
          const status = fs.existsSync(activeSkill) ? 'active' : 'désactivée';
          throw new Error(`La compétence "${item.name || item.id}" existe déjà dans le projet local (${status}).`);
        }
      }

      await fs.promises.mkdir(targetDir, { recursive: true });
      await fs.promises.cp(item.path, targetDir, { recursive: true });

      // Normalisation SKILL.md actif
      const disabledSkillFile = path.join(targetDir, 'SKILL.md.disabled');
      const activeSkillFile = path.join(targetDir, 'SKILL.md');
      if (fs.existsSync(disabledSkillFile) && !fs.existsSync(activeSkillFile)) {
        await fs.promises.rename(disabledSkillFile, activeSkillFile);
      }

      return { success: true, targetPath: targetDir };
    } else {
      // Règle
      const rulesDir = path.join(agentsDir, 'rules');
      await fs.promises.mkdir(rulesDir, { recursive: true });
      const cleanId = item.id.replace(/\.disabled$/, '').replace(/\.md$/, '');
      const activeFile = path.join(rulesDir, `${cleanId}.md`);
      const disabledFile = path.join(rulesDir, `${cleanId}.md.disabled`);

      if (fs.existsSync(activeFile) || fs.existsSync(disabledFile)) {
        const status = fs.existsSync(activeFile) ? 'active' : 'désactivée';
        throw new Error(`La règle "${item.name || cleanId}" existe déjà dans le projet local (${status}).`);
      }

      const targetFile = activeFile;
      const notice = await this.copyRuleForAntigravity(item.path, targetFile, options);

      return { success: true, targetPath: targetFile, notice };
    }
  }

  /**
   * Import vers Claude Code (.claude/rules/ + CLAUDE.md)
   */
  private static async importToClaudeLocal(
    item: ResourceItem,
    workspaceRoot: string
  ): Promise<{ success: boolean; targetPath: string; notice?: string }> {
    if (item.type === 'soul') {
      const targetFile = path.join(workspaceRoot, 'CLAUDE.md');
      if (fs.existsSync(targetFile)) {
        throw new Error('L\'Âme locale CLAUDE.md existe déjà dans le projet.');
      }
      await fs.promises.copyFile(item.path, targetFile);
      return { success: true, targetPath: targetFile };
    }

    const claudeDir = path.join(workspaceRoot, '.claude');

    if (item.type === 'skill' || item.type === 'workflow') {
      const targetDir = path.join(claudeDir, 'skills', item.id);
      if (fs.existsSync(targetDir)) {
        const activeSkill = path.join(targetDir, 'SKILL.md');
        const disabledSkill = path.join(targetDir, 'SKILL.md.disabled');
        if (fs.existsSync(activeSkill) || fs.existsSync(disabledSkill)) {
          const status = fs.existsSync(activeSkill) ? 'active' : 'désactivée';
          throw new Error(`La compétence "${item.name || item.id}" existe déjà dans le projet local (${status}).`);
        }
      }

      await fs.promises.mkdir(targetDir, { recursive: true });
      await fs.promises.cp(item.path, targetDir, { recursive: true });
      return { success: true, targetPath: targetDir };
    } else {
      // Règle
      const rulesDir = path.join(claudeDir, 'rules');
      await fs.promises.mkdir(rulesDir, { recursive: true });
      const cleanId = item.id.replace(/\.disabled$/, '').replace(/\.md$/, '');
      const activeFile = path.join(rulesDir, `${cleanId}.md`);
      const disabledFile = path.join(rulesDir, `${cleanId}.md.disabled`);

      if (fs.existsSync(activeFile) || fs.existsSync(disabledFile)) {
        const status = fs.existsSync(activeFile) ? 'active' : 'désactivée';
        throw new Error(`La règle "${item.name || cleanId}" existe déjà dans le projet local (${status}).`);
      }

      const targetFile = activeFile;
      await fs.promises.copyFile(item.path, targetFile);

      // Mise à jour de CLAUDE.md
      await this.updateClaudeMdWithRule(workspaceRoot, `.claude/rules/${cleanId}.md`);

      return { success: true, targetPath: targetFile };
    }
  }

  /**
   * Copie une règle vers un dossier rules/ d'Antigravity en garantissant un trigger valide
   * (sans trigger, Antigravity ignorerait la règle). Retourne un message si le frontmatter a été
   * complété ou si les motifs `globs` posent problème (portée élargie, motifs morts, liste YAML,
   * règle glob sans effet). La conversion des `paths:` suit le profil actif (D-6).
   */
  private static async copyRuleForAntigravity(
    sourcePath: string,
    targetFile: string,
    options: ImportOptions = {}
  ): Promise<string | undefined> {
    const content = await fs.promises.readFile(sourcePath, 'utf8');
    const profile = options.antigravityProfile ?? resolveActiveAntigravityProfile().profile;
    const prepared = ensureAntigravityTrigger(content, profile);
    await fs.promises.writeFile(targetFile, prepared.content, 'utf8');
    const notices = [
      ...(prepared.addedTrigger
        ? [`Le frontmatter a été complété avec « trigger: ${prepared.addedTrigger} », sans quoi Antigravity ignorerait la règle.`]
        : []),
      ...prepared.warnings.map((warning) => `⚠️ ${warning}`),
    ];
    return notices.length > 0 ? notices.join(' ') : undefined;
  }

  /**
   * Ajoute la directive de règle dans le bloc managé de CLAUDE.md
   */
  private static async updateClaudeMdWithRule(workspaceRoot: string, relativeRulePath: string): Promise<void> {
    const claudeMdPath = path.join(workspaceRoot, 'CLAUDE.md');
    const markerHeader = '<!-- MANAGED BY SKILLS & RULES MANAGER -->';
    const ruleLine = `- Rule: ${relativeRulePath}`;

    let content = '';
    if (fs.existsSync(claudeMdPath)) {
      content = await fs.promises.readFile(claudeMdPath, 'utf8');
    }

    if (content.includes(markerHeader)) {
      if (!content.includes(ruleLine)) {
        content = content.replace(markerHeader, `${markerHeader}\n${ruleLine}`);
      }
    } else {
      const managedSection = `\n\n${markerHeader}\n${ruleLine}\n`;
      content += managedSection;
    }

    await fs.promises.writeFile(claudeMdPath, content.trim() + '\n', 'utf8');
  }
}
