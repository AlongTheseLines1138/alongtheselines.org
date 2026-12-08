/* Everything the shop sells: one laser-cut plywood kit of each boat. Prices are
   PLACEHOLDERS: set your own before launch. Image paths and urls are relative to the
   Website folder. Numbers come from the kit generator's reports
   (Designs/<boat>/Kits/<mode>/lobster_report.txt or seiner_report.txt). */
window.ATL_CATALOG = {
  products: {
    "lobster-plywood": {
      design: "Downeast Lobster Boat",
      edition: "Laser-cut plywood kit",
      price: 145,
      scale: "1:36",
      summary: "176 laser-cut, labelled parts in poplar plywood and basswood. 12.4 in long finished.",   // numbers: sync_kit_files.py
      image: "assets/img/renders/lobster-laser-hero.webp",
      url: "kits/downeast-lobster-boat/index.html"
    },
    "seiner-plywood": {
      design: "Gig Harbor Purse Seiner",
      edition: "Laser-cut plywood kit",
      price: 185,
      scale: "1:48",
      summary: "139 laser-cut, labelled parts in poplar plywood and basswood. 16.0 in long finished.",   // numbers: sync_kit_files.py
      image: "assets/img/renders/seiner-laser-hero.webp",
      url: "kits/gig-harbor-purse-seiner/index.html"
    }
  }
};
