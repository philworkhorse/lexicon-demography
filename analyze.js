#!/usr/bin/env node
// Quantitative analysis of Pi Lexicon demographic data
// Prep work for the visualization project

const http = require('http');

function fetch(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
      res.on('error', reject);
    }).on('error', reject);
  });
}

async function analyze() {
  const state = await fetch('http://192.168.1.111:7890/api/state');
  
  const gen = state.generation;
  const living = Object.entries(state.words);
  const extinct = state.extinct || [];
  const compounds = Object.entries(state.compounds);
  const shifts = state.sound_shifts || [];
  
  console.log(`\n=== LEXICON DEMOGRAPHY — Gen ${gen} ===\n`);
  
  // 1. Population statistics
  const allWords = [...living.map(([w, d]) => ({
    word: w, ...d, alive: true, died: null
  })), ...extinct.map(e => ({
    ...e, alive: false
  }))];
  
  const totalBorn = state.stats.total_generated;
  const totalDead = state.stats.total_extinct;
  const currentPop = living.length;
  
  console.log(`Population: ${currentPop} living / ${totalDead} dead / ${totalBorn} total born`);
  console.log(`Mortality rate: ${(totalDead / totalBorn * 100).toFixed(1)}%`);
  console.log(`Birth rate: ${(totalBorn / gen).toFixed(2)} births/gen`);
  console.log(`Death rate: ${(totalDead / gen).toFixed(2)} deaths/gen`);
  console.log(`Compound rate: ${(compounds.length / gen).toFixed(3)} compounds/gen`);
  console.log(`Sound shift rate: ${(shifts.length / gen).toFixed(4)} shifts/gen`);
  
  // 2. Lifespan analysis (from extinct records)
  const lifespans = extinct.map(e => e.died - e.born);
  const avgLifespan = lifespans.reduce((a, b) => a + b, 0) / lifespans.length;
  const maxLifespan = Math.max(...lifespans);
  const minLifespan = Math.min(...lifespans);
  const medianLifespan = lifespans.sort((a, b) => a - b)[Math.floor(lifespans.length / 2)];
  
  // Stillborn rate (0 uses)
  const stillborn = extinct.filter(e => e.uses === 0);
  
  console.log(`\n--- Lifespan (from ${extinct.length} recent extinct) ---`);
  console.log(`Average: ${avgLifespan.toFixed(1)} gens`);
  console.log(`Median: ${medianLifespan} gens`);
  console.log(`Max: ${maxLifespan} gens`);
  console.log(`Min: ${minLifespan} gens`);
  console.log(`Stillborn (0 uses): ${stillborn.length}/${extinct.length} (${(stillborn.length/extinct.length*100).toFixed(1)}%)`);
  
  // Lifespan distribution (buckets)
  const buckets = {};
  for (const ls of lifespans) {
    const bucket = Math.floor(ls / 10) * 10;
    buckets[bucket] = (buckets[bucket] || 0) + 1;
  }
  console.log('\nLifespan distribution:');
  for (const [b, count] of Object.entries(buckets).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    const bar = '█'.repeat(Math.ceil(count / 1));
    console.log(`  ${b.padStart(3)}-${(Number(b)+9).toString().padStart(3)} gens: ${bar} (${count})`);
  }
  
  // 3. Category analysis
  const categoryLifespans = {};
  for (const e of extinct) {
    // We don't have category in extinct records, skip
  }
  
  // Living word ages
  const ages = living.map(([w, d]) => [w, d.meaning, gen - d.born, d.fitness]);
  ages.sort((a, b) => b[2] - a[2]);
  console.log('\n--- Living word ages ---');
  for (const [word, meaning, age, fitness] of ages.slice(0, 10)) {
    console.log(`  ${word} (${meaning}): age ${age}, fitness ${fitness.toFixed(2)}`);
  }
  
  // 4. Compound analysis by era
  const compoundsByEra = {};
  for (const [name, comp] of compounds) {
    const era = Math.floor(comp.born / 500) * 500;
    compoundsByEra[era] = (compoundsByEra[era] || 0) + 1;
  }
  console.log('\n--- Compound formation rate by era ---');
  for (const [era, count] of Object.entries(compoundsByEra).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    const endGen = Math.min(Number(era) + 499, gen);
    const gens = endGen - Number(era) + 1;
    const rate = (count / gens).toFixed(3);
    const bar = '█'.repeat(Math.ceil(count / 2));
    console.log(`  Gen ${era.padStart(4)}-${endGen.toString().padStart(4)}: ${bar} (${count}, ${rate}/gen)`);
  }
  
  // 5. Sound shift timing
  console.log(`\n--- Sound shifts (${shifts.length} total) ---`);
  const shiftsByEra = {};
  for (const s of shifts) {
    const era = Math.floor(s.gen / 500) * 500;
    shiftsByEra[era] = (shiftsByEra[era] || 0) + 1;
  }
  for (const [era, count] of Object.entries(shiftsByEra).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    console.log(`  Gen ${era}-${Number(era)+499}: ${count} shifts`);
  }
  
  // 6. Concept persistence (how many times each meaning has appeared)
  const meaningCounts = {};
  for (const [w, d] of living) {
    meaningCounts[d.meaning] = (meaningCounts[d.meaning] || 0) + 1;
  }
  // Can't get full history from API, but compounds tell us about historical concepts
  const conceptsInCompounds = {};
  for (const [name, comp] of compounds) {
    for (const m of comp.meanings) {
      conceptsInCompounds[m] = (conceptsInCompounds[m] || 0) + 1;
    }
  }
  console.log('\n--- Most compounded concepts ---');
  const sortedConcepts = Object.entries(conceptsInCompounds).sort((a, b) => b[1] - a[1]).slice(0, 20);
  for (const [concept, count] of sortedConcepts) {
    console.log(`  ${concept}: ${count} compounds`);
  }
  
  // 7. Recently formed compounds (last 200 gens)
  const recentCompounds = compounds.filter(([_, c]) => c.born > gen - 200);
  console.log(`\n--- Recent compounds (last 200 gens): ${recentCompounds.length} ---`);
  for (const [name, comp] of recentCompounds.sort((a, b) => a[1].born - b[1].born)) {
    console.log(`  Gen ${comp.born}: ${name} = ${comp.compound_meaning}`);
  }
  
  // 8. Key ratios
  console.log('\n--- Key demographic ratios ---');
  console.log(`Words per generation: ${(totalBorn / gen).toFixed(3)}`);
  console.log(`Turnover rate: ${((totalDead / gen) / currentPop * 100).toFixed(1)}% of population/gen`);
  console.log(`Compound-to-word ratio: ${(compounds.length / totalBorn).toFixed(3)}`);
  console.log(`Avg uses at death (recent): ${(extinct.reduce((a, e) => a + e.uses, 0) / extinct.length).toFixed(1)}`);
  
  // 9. Fitness distribution of living words
  const fitnesses = living.map(([_, d]) => d.fitness);
  fitnesses.sort((a, b) => a - b);
  console.log(`\n--- Fitness distribution (living) ---`);
  console.log(`Min: ${fitnesses[0].toFixed(2)}`);
  console.log(`Q1: ${fitnesses[Math.floor(fitnesses.length * 0.25)].toFixed(2)}`);
  console.log(`Median: ${fitnesses[Math.floor(fitnesses.length * 0.5)].toFixed(2)}`);
  console.log(`Q3: ${fitnesses[Math.floor(fitnesses.length * 0.75)].toFixed(2)}`);
  console.log(`Max: ${fitnesses[fitnesses.length - 1].toFixed(2)}`);
}

analyze().catch(console.error);
