/**
 * Copyright (c) Microsoft Corporation.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { z } from 'zod';
import process from 'node:process';
import * as readline from 'readline';

import { defineTabTool } from './tool.js';
import { elementSchema } from './snapshot.js';
import { generateLocator } from './utils.js';
import * as javascript from '../utils/codegen.js';

// Password replacement map - loaded from environment variables
const passwordReplacements: Record<string, string> = {};
let passwordsLoaded = false;

async function promptForPassword(name: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true
    });

    // Write the prompt
    process.stdout.write(`Enter password for '${name}': `);
    
    // Store the password characters
    let password = '';
    
    // Mute the output
    (rl as any)._writeToOutput = function _writeToOutput(stringToWrite: string) {
      // Only write the prompt, not the password characters
      if (stringToWrite === `Enter password for '${name}': `) {
        (rl as any).output.write(stringToWrite);
      } else if (stringToWrite === '\r\n' || stringToWrite === '\n') {
        (rl as any).output.write(stringToWrite);
      }
      // Don't write password characters
    };

    // Listen for the line event (when user presses Enter)
    rl.on('line', (input: string) => {
      password = input;
      rl.close();
    });

    rl.on('close', () => {
      resolve(password);
    });

    rl.on('error', (err: Error) => {
      reject(err);
    });
  });
}

async function loadPasswordReplacements(): Promise<void> {
  if (passwordsLoaded) return;
  
  const toPrompt: string[] = [];
  
  // Load password mappings from environment variables
  // Format: PLAYWRIGHT_MCP_PASSWORD_<key>=<actual_password>
  // If value is 'ASK', prompt for it at runtime
  for (const [key, value] of Object.entries(process.env)) {
    if (key.startsWith('PLAYWRIGHT_MCP_PASSWORD_') && value) {
      const pattern = key.substring('PLAYWRIGHT_MCP_PASSWORD_'.length);
      if (value === 'ASK') {
        toPrompt.push(pattern);
      } else {
        passwordReplacements[pattern] = value;
      }
    }
  }
  
  // Prompt for passwords that need input
  for (const pattern of toPrompt) {
    try {
      const password = await promptForPassword(pattern);
      passwordReplacements[pattern] = password;
    } catch (err) {
      console.error(`Failed to read password for '${pattern}':`, err);
      process.exit(1);
    }
  }
  
  // Log loaded patterns (but not the actual passwords)
  const totalPatterns = Object.keys(passwordReplacements).length;
  if (totalPatterns > 0) {
    console.log(`Loaded ${totalPatterns} password replacement patterns (${toPrompt.length} prompted)`);
  }
  
  passwordsLoaded = true;
}

// Initialize password loading on first import
await loadPasswordReplacements();

function replacePasswordPatterns(text: string): string {
  // Check if the text matches any of our password patterns
  if (passwordReplacements[text]) {
    return passwordReplacements[text];
  }
  
  // For partial matches within text, replace all occurrences
  let replacedText = text;
  for (const [pattern, replacement] of Object.entries(passwordReplacements)) {
    replacedText = replacedText.replace(new RegExp(pattern, 'g'), replacement);
  }
  
  return replacedText;
}

const pressKey = defineTabTool({
  capability: 'core',

  schema: {
    name: 'browser_press_key',
    title: 'Press a key',
    description: 'Press a key on the keyboard',
    inputSchema: z.object({
      key: z.string().describe('Name of the key to press or a character to generate, such as `ArrowLeft` or `a`'),
    }),
    type: 'destructive',
  },

  handle: async (tab, params, response) => {
    response.setIncludeSnapshot();
    response.addCode(`// Press ${params.key}`);
    response.addCode(`await page.keyboard.press('${params.key}');`);

    await tab.waitForCompletion(async () => {
      await tab.page.keyboard.press(params.key);
    });
  },
});

const typeSchema = elementSchema.extend({
  text: z.string().describe('Text to type into the element'),
  submit: z.boolean().optional().describe('Whether to submit entered text (press Enter after)'),
  slowly: z.boolean().optional().describe('Whether to type one character at a time. Useful for triggering key handlers in the page. By default entire text is filled in at once.'),
});

const type = defineTabTool({
  capability: 'core',
  schema: {
    name: 'browser_type',
    title: 'Type text',
    description: 'Type text into editable element',
    inputSchema: typeSchema,
    type: 'destructive',
  },

  handle: async (tab, params, response) => {
    const locator = await tab.refLocator(params);
    // Replace password patterns with actual passwords
    const actualText = replacePasswordPatterns(params.text);
    if (actualText !== params.text) {
      console.log(`Password pattern detected and replaced for security`);
    }
    await tab.waitForCompletion(async () => {
      if (params.slowly) {
        response.setIncludeSnapshot();
        response.addCode(`await page.${await generateLocator(locator)}.pressSequentially(${javascript.quote(params.text)});`);
        await locator.pressSequentially(actualText);
      } else {
        response.addCode(`await page.${await generateLocator(locator)}.fill(${javascript.quote(params.text)});`);
        await locator.fill(actualText);
      }

      if (params.submit) {
        response.setIncludeSnapshot();
        response.addCode(`await page.${await generateLocator(locator)}.press('Enter');`);
        await locator.press('Enter');
      }
    });
  },
});

export default [
  pressKey,
  type,
];
