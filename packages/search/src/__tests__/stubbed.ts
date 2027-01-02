export const stubbed = <T>(fake: object, type: new () => T): T => {
  if (!(fake instanceof type)) {
    throw new TypeError(`${type.name} is not stubbed with a fake`);
  }
  return fake;
};
