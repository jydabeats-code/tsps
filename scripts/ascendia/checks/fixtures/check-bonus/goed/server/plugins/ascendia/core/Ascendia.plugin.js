// The core loads the bonus module itself: a file in core/ may require it.
module.exports = {
  name: "Ascendia",
  register(api) {
    require("./Bonus.Ascendia").register(api);
  },
};
