/**
 * A helper, not a part: the widget group of The Ascent, the guide's screen (design.md › Client en
 * gemak › The Ascent op het scherm). It is a custom interface: the server registers it and the client
 * draws it with its shared runtime, so no client change is needed (server/docs/agents/interfaces.md).
 *
 *   left    the Ascensions of the design data and 'Always open', each with the player's state under
 *           its name; the column has room for MAX_TABS
 *   middle  a search box and the list of the chosen Ascension: what it opens, then its Climb
 *   right   the chosen tile or step: its name, its state and a body that scrolls
 *
 * The runtime switches the Ascensions, filters the list and fills the panel on the client, from rows
 * the server sends once per open. Group 31000 is Ascendia's first screen; TSPS's own custom
 * interfaces use 30003 to 30111.
 */
const { FLAG_OP1, TYPE_RECTANGLE, TYPE_TEXT, widgetGroup } = require("./Widgets.AscendiaGuide");

const GROUP_ID = 31000;
const MAIN_MODAL_UID = (161 << 16) | 16;
const ROW_SLOTS = 12;
const ROW_HEIGHT = 26;
/** The rows go out in parts, one per hidden text component: a widget text packet holds 64 KB. */
const DATA_PARTS = 10;
const COMPONENT = {
  ROOT: 0, FRAME: 1, SEARCH_BOX: 2, SEARCH_INPUT: 3, LIST_VIEW: 4, LIST_SCROLLBAR: 5, LAYOUT: 6,
  PANEL: 7, PANEL_TITLE: 8, PANEL_SUBTITLE: 9, BODY_VIEW: 10, BODY_SCROLLBAR: 11, BODY_TEXT: 12, BODY_HEIGHT: 13,
  TAB_START: 20, TAB_LABEL_START: 40, TAB_STATE_START: 60,
  DATA_START: 80,
  // Backgrounds before labels and states: siblings paint in the order of their ids.
  ROW_BACKGROUND_START: 100, ROW_LABEL_START: 120, ROW_STATE_START: 140,
};
const DATA_PART_COMPONENTS = Array.from({ length: DATA_PARTS }, (_, index) => COMPONENT.DATA_START + index);

const MODAL = { width: 494, height: 316 };
const TABS = { x: 10, y: 34, width: 92, height: 22, step: 24 };
const LIST = { x: 108, y: 58, width: 174, height: 240 };
const SEARCH = { x: 108, y: 34, width: 190, height: 20 };
const PANEL = { x: 304, y: 34, width: 180, height: 264 };
/** The tabs run from the top of the list down to its bottom, each within its own range of components. */
const MAX_TABS = Math.min(
  Math.floor((LIST.y + LIST.height - TABS.y - TABS.height) / TABS.step) + 1,
  COMPONENT.TAB_LABEL_START - COMPONENT.TAB_START,
);
const SCROLLBAR_WIDTH = 16;
/** The body's text is this wide; the panel's texts take the guide's estimate of its height from it. */
const BODY = { x: PANEL.x + 6, y: PANEL.y + 40, width: PANEL.width - 12 - SCROLLBAR_WIDTH, height: PANEL.height - 46 };
const BODY_TEXT_HEIGHT = 2000;
const LINE_HEIGHT = 12;

const COLOUR = { text: 0xe8ded0, gold: 0xffd27f, orange: 0xff981f, muted: 0xb8ab94, box: 0x211b16, button: 0x2b241b, hover: 0x3a3125 };
const FONT = { plain: 494, bold: 496 };

const uid = (component) => (GROUP_ID << 16) | component;

const text = (x, y, width, height, overrides = {}) => ({
  type: TYPE_TEXT, rawX: x, rawY: y, rawWidth: width, rawHeight: height, width, height,
  text: "", fontId: FONT.plain, textColor: COLOUR.text, textShadowed: true, ...overrides,
});
const box = (x, y, width, height, overrides = {}) => ({
  type: TYPE_RECTANGLE, rawX: x, rawY: y, rawWidth: width, rawHeight: height, width, height,
  filled: true, color: COLOUR.box, opacity: 32, ...overrides,
});
const hiddenText = () => ({ type: TYPE_TEXT, hidden: true, isHidden: true });

function addTabs(add, root, count) {
  for (let index = 0; index < count; index++) {
    const y = TABS.y + index * TABS.step;
    add(COMPONENT.TAB_START + index, root, box(TABS.x, y, TABS.width, TABS.height, {
      color: COLOUR.button, mouseOverColor: COLOUR.hover, actions: ["Open"], flags: FLAG_OP1,
    }));
    add(COMPONENT.TAB_LABEL_START + index, root, text(TABS.x + 4, y, TABS.width - 8, 12, { textColor: COLOUR.gold }));
    add(COMPONENT.TAB_STATE_START + index, root, text(TABS.x + 4, y + 10, TABS.width - 8, 12, { textColor: COLOUR.muted }));
  }
}

function addList(add, root) {
  add(COMPONENT.SEARCH_BOX, root, box(SEARCH.x, SEARCH.y, SEARCH.width, SEARCH.height, {
    color: COLOUR.button, mouseOverColor: COLOUR.hover, actions: ["Search"], flags: FLAG_OP1,
  }));
  add(COMPONENT.SEARCH_INPUT, root, text(SEARCH.x + 6, SEARCH.y, SEARCH.width - 12, SEARCH.height, {
    yTextAlignment: 1, actions: ["Search"], flags: FLAG_OP1,
  }));
  for (const component of DATA_PART_COMPONENTS) add(component, root, hiddenText());
  add(COMPONENT.LAYOUT, root, hiddenText());
  const list = add(COMPONENT.LIST_VIEW, root, {
    rawX: LIST.x, rawY: LIST.y, rawWidth: LIST.width, rawHeight: LIST.height,
    width: LIST.width, height: LIST.height, scrollWidth: LIST.width, scrollHeight: LIST.height,
  });
  add(COMPONENT.LIST_SCROLLBAR, root, {
    rawX: LIST.x + LIST.width, rawY: LIST.y, rawWidth: SCROLLBAR_WIDTH, rawHeight: LIST.height,
    width: SCROLLBAR_WIDTH, height: LIST.height, noClickThrough: true,
  });
  for (let slot = 0; slot < ROW_SLOTS; slot++) {
    add(COMPONENT.ROW_BACKGROUND_START + slot, list, box(0, 0, LIST.width - 2, ROW_HEIGHT - 2, { mouseOverColor: COLOUR.hover }));
    add(COMPONENT.ROW_LABEL_START + slot, list, text(4, 0, LIST.width - 10, 13, {
      overflowScroll: true, actions: ["Select"], flags: FLAG_OP1,
    }));
    add(COMPONENT.ROW_STATE_START + slot, list, text(4, 0, LIST.width - 10, 12, { textColor: COLOUR.muted }));
  }
}

function addPanel(add, root) {
  const { x, y, width, height } = PANEL;
  add(COMPONENT.PANEL, root, box(x, y, width, height));
  add(COMPONENT.PANEL_TITLE, root, text(x + 6, y + 4, width - 12, 18, { fontId: FONT.bold, textColor: COLOUR.orange, overflowScroll: true }));
  add(COMPONENT.PANEL_SUBTITLE, root, text(x + 6, y + 22, width - 12, 14, { textColor: COLOUR.muted }));
  const view = add(COMPONENT.BODY_VIEW, root, {
    rawX: BODY.x, rawY: BODY.y, rawWidth: BODY.width, rawHeight: BODY.height,
    width: BODY.width, height: BODY.height, scrollWidth: BODY.width, scrollHeight: BODY.height,
  });
  add(COMPONENT.BODY_SCROLLBAR, root, {
    rawX: BODY.x + BODY.width, rawY: BODY.y, rawWidth: SCROLLBAR_WIDTH, rawHeight: BODY.height,
    width: SCROLLBAR_WIDTH, height: BODY.height, noClickThrough: true,
  });
  add(COMPONENT.BODY_TEXT, view, text(0, 0, BODY.width, BODY_TEXT_HEIGHT, { lineHeight: LINE_HEIGHT }));
  add(COMPONENT.BODY_HEIGHT, root, hiddenText());
}

/** `tabLabels` in tab order: the Ascensions, then 'Always open'; at most MAX_TABS of them. */
function buildInterface(tabLabels) {
  const { widgets, add } = widgetGroup(GROUP_ID);
  const root = add(COMPONENT.ROOT, -1, {
    rawWidth: 18, rawHeight: 18, widthMode: 1, heightMode: 1,
    width: MODAL.width, height: MODAL.height, xPositionMode: 1, yPositionMode: 1,
  });
  add(COMPONENT.FRAME, root, { widthMode: 1, heightMode: 1, width: MODAL.width, height: MODAL.height });
  addTabs(add, root, tabLabels.length);
  addList(add, root);
  addPanel(add, root);
  const rowLabels = Array.from({ length: ROW_SLOTS }, (_, slot) => COMPONENT.ROW_LABEL_START + slot);
  return {
    groupId: GROUP_ID, widgets,
    search: {
      inputComponent: COMPONENT.SEARCH_INPUT, backgroundComponent: COMPONENT.SEARCH_BOX,
      dataComponent: DATA_PART_COMPONENTS[0], extraDataComponents: DATA_PART_COMPONENTS.slice(1),
      maxLength: 40, placeholder: "<col=8f7f66>Search this Ascension...</col>", focusOnOpen: false,
      caret: "|", textTemplate: "%s", focusColor: COLOUR.hover, blurColor: COLOUR.button,
    },
    list: {
      viewComponent: COMPONENT.LIST_VIEW, scrollbarComponent: COMPONENT.LIST_SCROLLBAR,
      slotCount: ROW_SLOTS, columns: 1, rowHeight: ROW_HEIGHT,
      backgroundStart: COMPONENT.ROW_BACKGROUND_START, iconStart: COMPONENT.ROW_LABEL_START,
      itemLabel: "%name", textOnly: true, headerLabel: "<col=ff981f>%name</col>", clickable: true,
      textColumns: [{ start: COMPONENT.ROW_STATE_START, field: "state", baseY: 13 }],
      // The panel is filled on the client from each row's `panel` texts, the moment a row is clicked.
      select: {
        op: 1,
        texts: { title: COMPONENT.PANEL_TITLE, subtitle: COMPONENT.PANEL_SUBTITLE, body: COMPONENT.BODY_TEXT, bodyHeight: COMPONENT.BODY_HEIGHT },
      },
    },
    scroll: [{
      viewComponent: COMPONENT.BODY_VIEW, scrollbarComponent: COMPONENT.BODY_SCROLLBAR,
      contentHeightComponent: COMPONENT.BODY_HEIGHT,
      resetOnComponents: [...rowLabels, ...tabLabels.map((_, index) => COMPONENT.TAB_START + index)],
    }],
    tabs: {
      components: tabLabels.map((_, index) => COMPONENT.TAB_START + index),
      labelComponents: tabLabels.map((_, index) => COMPONENT.TAB_LABEL_START + index),
      labels: tabLabels,
      activeTemplate: "<col=ffffff>%s</col>", inactiveTemplate: "<col=ffd27f>%s</col>",
      layoutComponent: COMPONENT.LAYOUT, clearQuery: true,
    },
  };
}

module.exports = {
  GROUP_ID, MAIN_MODAL_UID, COMPONENT, MAX_TABS, ROW_SLOTS, DATA_PART_COMPONENTS, BODY, LINE_HEIGHT, uid, buildInterface,
};
