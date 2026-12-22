// 시험용: 시계를 TIME_OFFSET_MS 만큼 옮긴다 (서버·에뮬레이터·시험 스크립트가 같은 값을 쓴다)
const offset = Number(process.env.TIME_OFFSET_MS || 0);
if (offset) {
  const RealDate = Date;
  const realNow = RealDate.now.bind(RealDate);
  class ShiftedDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(realNow() + offset);
      else super(...args);
    }
    static now() { return realNow() + offset; }
    static parse(s) { return RealDate.parse(s); }
    static UTC(...a) { return RealDate.UTC(...a); }
  }
  globalThis.Date = ShiftedDate;
}
