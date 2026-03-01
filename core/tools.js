// ═══════════════════════════════════════════════════════════
//  AATROX — Tool Runner
//  Maps tool names to window.aatrox.tools calls
// ═══════════════════════════════════════════════════════════

export class ToolRunner {
  async execute(toolName, args) {
    const t = window.aatrox.tools;

    switch (toolName) {
      case 'shell':         return await t.shell(args);
      case 'readFile':      return await t.readFile(args);
      case 'writeFile':     return await t.writeFile(args);
      case 'appendFile':    return await t.appendFile(args);
      case 'deleteFile':    return await t.deleteFile(args);
      case 'listDir':       return await t.listDir(args);
      case 'moveFile':      return await t.moveFile(args);
      case 'openApp':       return await t.openApp(args);
      case 'openUrl':       return await t.openUrl(args);
      case 'openFile':      return await t.openFile(args);
      case 'getClipboard':  return await t.getClipboard();
      case 'setClipboard':  return await t.setClipboard(args);
      case 'searchWeb':     return await t.searchWeb(args);
      case 'fetchWeb':      return await t.fetchWeb(args);
      case 'getEnvInfo':    return await t.getEnvInfo();
      case 'screenshot':    return await t.screenshot();
      default:
        throw new Error(`Ferramenta desconhecida: ${toolName}`);
    }
  }
}
