import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {EQUIPMENT_COLLECTION,equipmentCategory} from '../app/61f9e9de0a/equipment-collection.js';

test('equipment art uses recognized club categories without guessing manufacturer models',()=>{
  const examples=[
    ['Driver','driver'],['R7 Mini Driver','mini'],['3W','fairway'],
    ['5 Wood','fairway'],['4HY','hybrid'],['3-Hybrid','hybrid'],
    ['7 Iron','iron'],['4i','iron'],['Pitching Wedge','wedge'],
    ['56°','wedge'],['SW','wedge'],['Mallet Putter','putter'],
    ['R7',''],['G440K',''],['','']
  ];
  for(const [name,category] of examples)assert.equal(equipmentCategory(name),category||null,name);
  assert.equal(equipmentCategory({name:'Custom equipment',category:'mini'}),'mini');
  assert.equal(equipmentCategory({name:'Driver',category:'../../index'}),'driver');
  for(const category of Object.keys(EQUIPMENT_COLLECTION)){
    assert.ok(existsSync(new URL('../app/61f9e9de0a/equipment-art/'+category+'.webp',import.meta.url)));
  }
});
