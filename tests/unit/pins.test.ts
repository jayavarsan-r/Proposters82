import { describe, expect, it } from 'vitest';
import { readPins } from '../../scripts/live/read-pins.mjs';

describe('the official PIN code list', () => {
  it('reads one state for each PIN code, whatever is in the other columns', () => {
    const list = [
      '\uFEFFCircleName,OfficeName,Pincode,OfficeType,District,StateName,Latitude',
      'Tamilnadu Circle,"Anna Salai, ""HO""",600002,HO,CHENNAI,TAMIL NADU,13.06',
      'Tamilnadu Circle,Villianur,605110,PO,PONDICHERRY,PONDICHERRY,NA',
      'Tamilnadu Circle,Kottakuppam,605104,BO,VILLUPURAM,Tamil  Nadu,NA',
      'Tamilnadu Circle,A,605001,BO,X,PUDUCHERRY,NA',
      'Tamilnadu Circle,B,605001,BO,X,TAMIL NADU,NA',
      'J&K Circle,C,190001,BO,X,JAMMU AND KASHMIR,NA',
      'Broken,D,,BO,X,TAMIL NADU,NA',
      'Broken,E,600003,BO,X,NA,NA',
    ].join('\r\n');
    expect(readPins(list)).toEqual({
      pins: { 600002: 'Tamil Nadu', 605110: 'Puducherry', 605104: 'Tamil Nadu', 605001: 'Puducherry', 190001: 'Jammu and Kashmir' },
      shared: ['605001'],
    });
  });

  it('refuses another kind of file', () => {
    expect(() => readPins('name,city\nA,B\n')).toThrow('official list');
  });
});
