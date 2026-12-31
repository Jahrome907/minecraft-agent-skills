# Minecraft Agent Skills

14 skills for Minecraft mods, plugins, datapacks, art, survival AI, and server administration.
Supports Minecraft 26.x, with examples for 1.21.x and Forge 1.20.1.
Use the skill folders directly or install the Codex or Claude Code plugin.

## Install

Install one copy of each skill for the host you use. Preserve unrelated local
skills when a target already exists. Copy only the selected skill folders if
you do not need the whole bundle; do not copy this repository's `AGENTS.md`
into a Minecraft project.

| Host | Copy or install |
| --- | --- |
| Codex, Google Antigravity, or Gemini CLI | `.agents/skills/` into the project's `.agents/skills/` |
| Older Codex hosts | `.codex/skills/` only if that host uses the legacy location |
| Claude Code | `.claude/skills/` into the project's `.claude/skills/` |
| Codex plugin | `.agents/plugins/marketplace.json` and `plugins/minecraft-codex-skills/` |
| Claude Code plugin | `plugins/minecraft-codex-skills/` |

For a Codex plugin install, keep the marketplace file and plugin directory under
the same project root, open the plugins surface, and install
`minecraft-codex-skills`. For Claude Code, run:

```bash
claude --plugin-dir ./plugins/minecraft-codex-skills
```

The raw folders and plugin are alternative installation methods. Loading both
can expose duplicate skills. `minecraft-imagegen` needs an image-generation
tool supplied by the host or an already connected integration.

In Antigravity CLI, use `/skills` to confirm discovery and
`/minecraft-datapack` to select that skill explicitly. In Gemini CLI, use
`/skills list` from the project workspace.

<!-- markdownlint-disable MD033 -->
<p align="center">
  <img src="docs/assets/how-it-works.svg" alt="How the Minecraft Agent Skills bundle is installed and routed" width="100%" />
</p>
<!-- markdownlint-enable MD033 -->

## Skills

| Skill | Use it for |
| --- | --- |
| `minecraft-modding` | NeoForge, Fabric, and Forge 1.20.1 mods |
| `minecraft-plugin-dev` | Paper, Bukkit, and Spigot plugins |
| `minecraft-datapack` | Vanilla datapacks, functions, loot, and advancements |
| `minecraft-commands-scripting` | Commands, scoreboards, NBT, and RCON scripting |
| `minecraft-multiloader` | Architectury projects targeting NeoForge and Fabric |
| `minecraft-testing` | JUnit, MockBukkit, and GameTests |
| `minecraft-ci-release` | GitHub Actions and Modrinth/CurseForge releases |
| `minecraft-world-generation` | Biomes, dimensions, structures, and features |
| `minecraft-resource-pack` | Textures, models, sounds, fonts, and shaders |
| `minecraft-imagegen` | Pack art, concepts, thumbnails, and UI mockups |
| `minecraft-server-admin` | Hosting, tuning, backups, proxies, and operations |
| `minecraft-worldedit-ops` | Safe WorldEdit selections, schematics, and brushes |
| `minecraft-essentials-ops` | EssentialsX configuration, moderation, and economy |
| `minecraft-survival-ai` | Autonomous survival bot mechanics, pathfinding, and Game-AI patterns |

## Usage

Describe the task and Minecraft version. For example:

- "Fix this Paper 1.21.11 command without upgrading the server."
- "Add a 26.4.1 datapack recipe, run its validator and flag any in-game checks left."
- "Review this Velocity configuration and suggest changes."

The agent reads the relevant skill and uses your project's version settings.
Select the model and reasoning level in your coding agent. In Codex, choose
GPT-6.3 Astra in the composer or with `/model` when available. For example,
start the CLI in your Minecraft project with `codex -m gpt-6.3-astra`. The
skills inherit the session model and leave account defaults unchanged.

| Coding agent | Current model examples |
| --- | --- |
| Codex | [GPT-6.3 Astra and GPT-6.2 Sol](https://learn.chatgpt.com/docs/models) |
| Claude Code | [Claude Opus 5.5 and Claude Fable 5.2](https://platform.claude.com/docs/en/models/overview) |
| Google Antigravity | [Gemini 4 Neon](https://antigravity.google/blog/gemini-4-neon-in-google-antigravity/) |

Bundled validators check file structure and common mistakes. Test builds and
in-game behavior in your Minecraft project.
For new vanilla Java projects, check [26.4.1](https://www.minecraft.net/en-us/article/minecraft-java-edition-26-4-1)
and the [26.4 technical changes](https://www.minecraft.net/en-us/article/minecraft-java-edition-26-4).
Keep existing pins. The [26.3 examples](docs/skill-audit-2026-11.md) target
specific platform builds. Verify loader, server, and plugin support before
changing those versions.

## Maintaining the bundle

Use Node 22 or newer and Bash (Git Bash works on Windows). Edit
`.agents/skills/`, then run:

```bash
npm run sync:skills
npm run check
```

The sync command refreshes `.codex/skills/`, `.claude/skills/`, and the plugin
bundle. The copied skill directories do not need the repository's Node tooling.

## License

[MIT](LICENSE)
