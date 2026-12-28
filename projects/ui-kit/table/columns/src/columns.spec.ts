import { columnsOf } from './columns';

describe('columns from data', () => {
  it('one column a key, in the order the keys appear, each as wide as its widest value or header, within its bounds', () => {
    const readings = Array.from({ length: 3 }, (_, i) =>
      Object.fromEntries([['sensorId', `s-${i}`], ...Array.from({ length: 55 }, (_, k) => [`reading_${k}`, i * k * 1.5])]),
    );
    readings[1]!['notes'] = 'A very long note that runs on past the widest column a table allows';
    const columns = columnsOf(readings, { skip: ['sensorId'] });
    expect(columns).toHaveLength(56);
    expect(columns[0]).toEqual({ key: 'reading_0', label: 'Reading 0', width: 104 });
    expect(columns.at(-1)).toEqual({ key: 'notes', label: 'Notes', width: 320 });
    expect(columnsOf([{ a: 1 }], { min: 90 })[0]!.width, 'never narrower than min').toBe(90);
    expect(columnsOf([{ readingAt: 'x' }])[0]!.label).toBe('Reading at');
  });
});
