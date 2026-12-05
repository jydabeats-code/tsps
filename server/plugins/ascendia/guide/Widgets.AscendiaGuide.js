/**
 * A helper, not a part: builds the widgets of a screen that is not in the game cache. The client's
 * widget node needs every field it reads, so each widget starts from the defaults below and a caller
 * names only what differs (server/docs/agents/interfaces.md). The guide keeps this helper of its own:
 * it loads no file outside its folder.
 */

/** An action's transmit bit: action i is op i + 1, and the client only sends an op whose bit is set. */
const FLAG_OP1 = 1 << 1;
const TYPE_LAYER = 0;
const TYPE_RECTANGLE = 3;
const TYPE_TEXT = 4;

/** What every widget has unless the caller says otherwise. */
const DEFAULTS = Object.freeze({
  childIndex: -1, isIf3: true, type: TYPE_LAYER, contentType: 0,
  rawX: 0, rawY: 0, rawWidth: 0, rawHeight: 0, widthMode: 0, heightMode: 0, xPositionMode: 0, yPositionMode: 0,
  x: 0, y: 0, width: 0, height: 0, scrollX: 0, scrollY: 0, scrollWidth: 0, scrollHeight: 0,
  isHidden: false, hidden: false, cachedHidden: false, rootIndex: -1, cycle: -1,
  modelFrame: 0, modelFrameCycle: 0, aspectWidth: 1, aspectHeight: 1, itemId: -1, itemQuantity: 0,
});

/** A group to add widgets to: add(component, parentUid, fields) returns the new widget's uid (-1 parent: the root). */
function widgetGroup(groupId) {
  const widgets = [];
  const add = (component, parent, fields = {}) => {
    const id = (groupId << 16) | component;
    widgets.push({ ...DEFAULTS, uid: id, id, parentUid: parent, groupId, fileId: component, ...fields });
    return id;
  };
  return { widgets, add };
}

module.exports = { FLAG_OP1, TYPE_RECTANGLE, TYPE_TEXT, widgetGroup };
