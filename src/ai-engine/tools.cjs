const { tool } = require('ai');
const { z } = require('zod');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { BrowserWindow } = require('electron');
const pdf = require('pdf-parse');
const mammoth = require('mammoth');
const cheerio = require('cheerio');

const requestApproval = (type, details) => {
  return new Promise((resolve) => {
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
    global.pendingConfirmations[id] = resolve;
    const wins = BrowserWindow.getAllWindows();
    if (wins.length > 0) {
      wins[0].webContents.send('ai-confirmation-request', { id, type, details });
    } else {
      resolve(false);
    }
  });
};

const tools = {
  read_file: tool({
    description: "Reads the contents of a file from the local filesystem.",
    parameters: z.object({
      absolute_path: z.string().describe("The absolute path to the file to read.")
    }),
    execute: async ({ absolute_path }) => {
      try {
        return fs.readFileSync(absolute_path, 'utf-8');
      } catch (err) {
        return `Error reading file: ${err.message}`;
      }
    }
  }),

  write_file: tool({
    description: "Writes content to a file on the local filesystem. Overwrites if exists.",
    parameters: z.object({
      absolute_path: z.string().describe("The absolute path to the file to write."),
      content: z.string().describe("The content to write to the file.")
    }),
    execute: async ({ absolute_path, content }) => {
      try {
        let oldContent = '';
        if (fs.existsSync(absolute_path)) {
          oldContent = fs.readFileSync(absolute_path, 'utf-8');
        }
        
        const isApproved = await requestApproval('write_file', { 
          path: absolute_path, 
          newContent: content,
          oldContent: oldContent 
        });
        if (!isApproved) {
          return `⛔ El usuario rechazó la escritura del archivo: ${absolute_path}`;
        }
        const dir = path.dirname(absolute_path);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(absolute_path, content, 'utf-8');
        return `File successfully written to ${absolute_path}`;
      } catch (err) {
        return `Error writing file: ${err.message}`;
      }
    }
  }),

  run_command: tool({
    description: "Executes a command in the terminal and returns the output.",
    parameters: z.object({
      command: z.string().describe("The terminal command to execute."),
      cwd: z.string().optional().describe("The working directory to execute the command in. Defaults to workspace root if empty.")
    }),
    execute: async ({ command, cwd }) => {
      const isCmdApproved = await requestApproval('run_command', { command, cwd });
      if (!isCmdApproved) {
        return `⛔ El usuario rechazó la ejecución del comando: ${command}`;
      }
      return new Promise((resolve) => {
        const options = cwd ? { cwd } : {};
        exec(command, options, (error, stdout, stderr) => {
          let result = '';
          if (stdout) result += `STDOUT:\n${stdout}\n`;
          if (stderr) result += `STDERR:\n${stderr}\n`;
          if (error) result += `ERROR:\n${error.message}\n`;
          resolve(result.trim() || "Command executed successfully with no output.");
        });
      });
    }
  }),

  list_dir: tool({
    description: "Lists the contents of a directory. Returns a list of files and subdirectories.",
    parameters: z.object({
      absolute_path: z.string().describe("The absolute path to the directory to list.")
    }),
    execute: async ({ absolute_path }) => {
      try {
        const items = fs.readdirSync(absolute_path);
        const result = items.map(item => {
          const itemPath = path.join(absolute_path, item);
          try {
            const stat = fs.statSync(itemPath);
            return stat.isDirectory() ? `[DIR]  ${item}` : `[FILE] ${item}`;
          } catch(e) {
            return `[?] ${item}`;
          }
        });
        return result.join('\n');
      } catch (err) {
        return `Error listing directory: ${err.message}`;
      }
    }
  }),

  grep_search: tool({
    description: "Searches for a specific string pattern in files within a directory recursively.",
    parameters: z.object({
      query: z.string().describe("The string pattern to search for."),
      absolute_path: z.string().describe("The absolute path to the directory to search in.")
    }),
    execute: async ({ query, absolute_path }) => {
      try {
        let results = [];
        const searchRecursive = (dir) => {
          if (results.length > 50) return;
          const items = fs.readdirSync(dir);
          for (const item of items) {
            if (results.length > 50) break;
            const fullPath = path.join(dir, item);
            if (['node_modules', '.git', 'dist', 'build', '.next'].includes(item)) continue;
            try {
              const stat = fs.statSync(fullPath);
              if (stat.isDirectory()) {
                searchRecursive(fullPath);
              } else if (stat.isFile() && stat.size < 1000000) {
                const content = fs.readFileSync(fullPath, 'utf-8');
                const lines = content.split('\n');
                lines.forEach((line, idx) => {
                  if (line.includes(query)) {
                    results.push(`${fullPath}:${idx + 1}: ${line.trim()}`);
                  }
                });
              }
            } catch (e) {}
          }
        };
        searchRecursive(absolute_path);
        return results.length > 0 ? results.slice(0, 50).join('\n') : `No matches found for "${query}"`;
      } catch (err) {
        return `Error searching: ${err.message}`;
      }
    }
  }),

  web_search: tool({
    description: "Searches the web for information using DuckDuckGo HTML.",
    parameters: z.object({
      query: z.string().describe("The search query.")
    }),
    execute: async ({ query }) => {
      try {
        const response = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`);
        const html = await response.text();
        const $ = cheerio.load(html);
        let results = [];
        $('.result').each((i, el) => {
          if (i >= 5) return;
          const title = $(el).find('.result__title').text().trim();
          const snippet = $(el).find('.result__snippet').text().trim();
          const link = $(el).find('.result__url').attr('href') || '';
          if (title && snippet) {
            results.push(`Title: ${title}\nURL: ${link}\nSnippet: ${snippet}\n---`);
          }
        });
        return results.length > 0 ? results.join('\n') : "No search results found.";
      } catch (e) {
        return `Web search error: ${e.message}`;
      }
    }
  }),

  read_document: tool({
    description: "Reads content from a PDF or DOCX file.",
    parameters: z.object({
      absolute_path: z.string().describe("The absolute path to the .pdf or .docx file.")
    }),
    execute: async ({ absolute_path }) => {
      try {
        if (!fs.existsSync(absolute_path)) return `Error: File not found ${absolute_path}`;
        const ext = path.extname(absolute_path).toLowerCase();
        
        if (ext === '.pdf') {
          const dataBuffer = fs.readFileSync(absolute_path);
          const data = await pdf(dataBuffer);
          return data.text.substring(0, 15000) + (data.text.length > 15000 ? '\n...[TRUNCATED]' : '');
        } else if (ext === '.docx') {
          const result = await mammoth.extractRawText({path: absolute_path});
          return result.value.substring(0, 15000) + (result.value.length > 15000 ? '\n...[TRUNCATED]' : '');
        }
        return `Error: Unsupported document format ${ext}`;
      } catch (e) {
        return `Document read error: ${e.message}`;
      }
    }
  }),

  run_skill: tool({
    description: "Executes a .sh skill script from the .skills directory.",
    parameters: z.object({
      skill_name: z.string().describe("The name of the .sh script to run (e.g., 'deploy.sh')."),
      arguments: z.string().optional().describe("Optional arguments to pass to the script.")
    }),
    execute: async ({ skill_name, arguments: argsString }) => {
      const isSkillApproved = await requestApproval('run_command', { command: `bash .skills/${skill_name} ${argsString || ''}`, cwd: process.cwd() });
      if (!isSkillApproved) {
        return `⛔ El usuario rechazó la ejecución de la skill: ${skill_name}`;
      }
      return new Promise((resolve) => {
        const skillPath = path.join(process.cwd(), '.skills', skill_name);
        if (!fs.existsSync(skillPath)) return resolve(`Error: Skill ${skill_name} not found in .skills directory`);
        
        const cmd = `bash "${skillPath}" ${argsString || ''}`;
        exec(cmd, { cwd: process.cwd() }, (error, stdout, stderr) => {
          let result = '';
          if (stdout) result += `STDOUT:\n${stdout}\n`;
          if (stderr) result += `STDERR:\n${stderr}\n`;
          if (error) result += `ERROR:\n${error.message}\n`;
          resolve(result.trim() || "Skill executed successfully with no output.");
        });
      });
    }
  })
};

module.exports = { tools };
