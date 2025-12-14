let pondList: any[] = [];
let setPondListFn: ((list: any[]) => void) | null = null;

export const PondStore = {
  setPondListFunction: (fn: (list: any[]) => void) => {
    setPondListFn = fn;
  },
  updatePondList: (newList: any[]) => {
    pondList = newList;
    if (setPondListFn) setPondListFn(newList);
  },
  getPondById: (id: string) => {
    return pondList.find(p => p.id === id);
  },
  getPondList: () => {
    return pondList;
  }
};
