import { sortExperiences } from "../utils/experience";

const job = (id, startDate, endDate, currentlyWorkHere = false) => ({
  id, startDate, endDate, currentlyWorkHere,
});

describe("sortExperiences", () => {
  it("puts current roles first", () => {
    const sorted = sortExperiences([
      job("old", "2020-01", "2021-01"),
      job("now", "2019-01", null, true),
    ]);
    expect(sorted.map((j) => j.id)).toEqual(["now", "old"]);
  });

  it("orders past roles by newest end date", () => {
    const sorted = sortExperiences([
      job("a", "2020-01", "2021-06"),
      job("b", "2021-01", "2024-03"),
      job("c", "2018-01", "2019-12"),
    ]);
    expect(sorted.map((j) => j.id)).toEqual(["b", "a", "c"]);
  });

  it("breaks end-date ties with the newest start date", () => {
    const sorted = sortExperiences([
      job("earlier", "2020-01", "2024-01"),
      job("later", "2022-05", "2024-01"),
    ]);
    expect(sorted.map((j) => j.id)).toEqual(["later", "earlier"]);
  });

  it("sorts several current roles by newest start date", () => {
    const sorted = sortExperiences([
      job("first", "2021-01", null, true),
      job("second", "2024-07", null, true),
    ]);
    expect(sorted.map((j) => j.id)).toEqual(["second", "first"]);
  });

  it("does not change the original array", () => {
    const items = [job("a", "2020-01", "2021-01"), job("b", "2022-01", "2023-01")];
    const copy = [...items];
    sortExperiences(items);
    expect(items).toEqual(copy);
  });

  it("handles an empty list", () => {
    expect(sortExperiences([])).toEqual([]);
  });
});
