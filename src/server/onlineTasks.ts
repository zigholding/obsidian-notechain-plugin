import type { ListItemCache } from 'obsidian';

// Match ordinary Markdown task states, including nested, quoted, and numbered lists.
const taskPrefix = /^((?:[ \t]*>[ \t]?)*[ \t]*(?:[-+*]|\d{1,9}[.)])[ \t]+\[)([ xX])(\](?=[ \t]|$))/;

export function markOnlineTasks(markdown: string, items: ListItemCache[]): string {
    const parts = markdown.split(/(\r\n|\r|\n)/);
    for (const item of items) {
        if (item.task !== ' ' && item.task !== 'x' && item.task !== 'X') continue;
        const line = item.position.start.line;
        const index = line * 2;
        const text = parts[index];
        const match = text?.match(taskPrefix);
        if (!match || match[2] !== item.task) continue;
        const marker = '<span data-nc-task-source="' + line + '"></span>';
        parts[index] = match[0] + ' ' + marker + text.slice(match[0].length);
    }
    return parts.join('');
}

export function updateOnlineTask(markdown: string, line: number, checked: boolean): string | null {
    const parts = markdown.split(/(\r\n|\r|\n)/);
    const index = line * 2;
    const text = parts[index];
    const match = text?.match(taskPrefix);
    if (!match) return null;
    const status = checked ? (match[2] === 'X' ? 'X' : 'x') : ' ';
    parts[index] = match[1] + status + match[3] + text.slice(match[0].length);
    return parts.join('');
}
