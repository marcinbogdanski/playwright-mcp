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

import { defineTabTool } from './tool.js';
import { elementSchema } from './snapshot.js';
import { generateLocator } from './utils.js';
import * as javascript from '../utils/codegen.js';

// Password replacement map - loaded from environment variables
const passwordReplacements: Record<string, string> = loadPasswordReplacements();

function loadPasswordReplacements(): Record<string, string> {
  const replacements: Record<string, string> = {};
  
  // Load password mappings from environment variables
  // Format: PLAYWRIGHT_MCP_PASSWORD_<key>=<actual_password>
  // Example: PLAYWRIGHT_MCP_PASSWORD_MyPassword_01=MyActualPassword_01
  for (const [key, value] of Object.entries(process.env)) {
    if (key.startsWith('PLAYWRIGHT_MCP_PASSWORD_') && value) {
      // Extract the pattern name from the env var name
      const pattern = key.substring('PLAYWRIGHT_MCP_PASSWORD_'.length);
      replacements[pattern] = value;
    }
  }
  
  // Log loaded patterns (but not the actual passwords)
  if (Object.keys(replacements).length > 0) {
    console.log(`Loaded ${Object.keys(replacements).length} password replacement patterns`);
  }
  
  return replacements;
}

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
