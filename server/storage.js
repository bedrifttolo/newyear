// Lagrer hele spillet i én JSON-fil i datamappen.
// Hver endring skrives til en ny fil, tvinges ned på disk og bytter så plass med den gamle.
// Strømbrudd midt i en lagring gir derfor enten gammel eller ny fil, aldri en halv.
import fs from 'node:fs';
import path from 'node:path';
import { scores } from '../shared/game.js';
import { migrate } from './migrate.js';

export class Storage {
  constructor(dir) {
    this.dir = dir;
    this.file = path.join(dir, 'spill.json');
    this.previous = path.join(dir, 'spill.forrige.json');
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
  }

  /** Nyeste lesbare lagring, eller null hvis det ikke finnes noen. */
  load() {
    for (const file of [this.file, this.previous]) {
      if (!fs.existsSync(file)) continue;
      try {
        const doc = migrate(JSON.parse(fs.readFileSync(file, 'utf8')));
        for (const { total } of Object.values(scores(doc.state))) {
          if (!Number.isFinite(total)) throw new Error('ugyldig poengsum');
        }
        if (!Number.isInteger(doc.rev)) throw new Error('mangler versjon');
        return doc;
      } catch (error) {
        // Slett aldri en fil vi ikke forstår. Legg den til side så den kan reddes for hånd.
        const aside = `${file}.odelagt-${Date.now()}`;
        fs.renameSync(file, aside);
        console.error(`Kunne ikke lese ${file} (${error.message}). Flyttet til ${aside}.`);
      }
    }
    return null;
  }

  save(doc) {
    const temp = `${this.file}.ny`;
    const fd = fs.openSync(temp, 'w');
    try {
      fs.writeSync(fd, JSON.stringify(doc));
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    if (fs.existsSync(this.file)) fs.renameSync(this.file, this.previous);
    fs.renameSync(temp, this.file);
  }
}
