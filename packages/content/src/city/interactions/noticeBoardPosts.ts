/** Rotating daily notice board entries (32 posts across bounties, market ads, flavor & warnings) [REQ-P14-19]. */

export interface TownReadableDef {
  readonly id: string;
  readonly category: "notice" | "shop-menu" | "statue-plaque" | "sump-graffiti" | "mailbox-letter" | "signpost";
  readonly title: string;
  readonly body: string;
  readonly zoneId: string;
  readonly x: number;
  readonly y: number;
}

const NB_POS = { zoneId: "overworld", x: 25.6, y: -8.2 } as const;

export const NOTICE_BOARD_POSTS: readonly TownReadableDef[] = [
  { id: "nb-01", category: "notice", title: "Lost Silver Locket", body: "Dropped near West Canal stairs—reward of 15g from Auntie Wren.", ...NB_POS },
  { id: "nb-02", category: "notice", title: "Fresh Honey Buns!", body: "Sera pulls golden walnut loaves out at 04:30 sharp—two copper per crust.", ...NB_POS },
  { id: "nb-03", category: "notice", title: "Canteen Refill Reminder", body: "Boil Sump grate runoff twice or visit Halden's Bathhouse cisterns instead.", ...NB_POS },
  { id: "nb-04", category: "notice", title: "Bounty: Timber Wolves", body: "East Forest caravans report four packs prowling past Mill Gate.", ...NB_POS },
  { id: "nb-05", category: "notice", title: "Garrison Sparring Open", body: "Commander Aldric hosts 30-second yard bouts—15g purse wagered!", ...NB_POS },
  { id: "nb-06", category: "notice", title: "Sun-Alloy Missing", body: "One stamped ingot walked off Bramwell's quench bench. Honest tip pays 10g.", ...NB_POS },
  { id: "nb-07", category: "notice", title: "Cherry Petal Sweep", body: "Civic gardeners seek dawn sweepers around the Clock Fountain plaza.", ...NB_POS },
  { id: "nb-08", category: "notice", title: "Dye Vat Notice", body: "Madame Ottoline forbids rinsing indigo boots in the public drinking fountain.", ...NB_POS },
  { id: "nb-09", category: "notice", title: "Clockwork Tunings", body: "Pocketwatches & crossbows balanced before noon at Brassfeather Clockworks.", ...NB_POS },
  { id: "nb-10", category: "notice", title: "Fresh Ice-Perch", body: "Gill Harrow's canal catch lands daily 05:00—five bronze skewers warm on the dock.", ...NB_POS },
  { id: "nb-11", category: "notice", title: "Koi Pond Etiquette", body: "Please do not feed pickled herring to Auntie Wren's teacup carp.", ...NB_POS },
  { id: "nb-12", category: "notice", title: "Hearthstone Deeds", body: "Two limestone cottages open on Hearthstone Row—inquire with Greta.", ...NB_POS },
  { id: "nb-13", category: "notice", title: "Seedling Swap", body: "Posy trades marigold slips for glow-cap compost any morning.", ...NB_POS },
  { id: "nb-14", category: "notice", title: "Twelve Missing Volumes", body: "Vesper seeks stamped brass-spined founder books across every ward.", ...NB_POS },
  { id: "nb-15", category: "notice", title: "Night Curfew Lanterns", body: "Helena lights brass lamps at dusk—stay along lit main cobbles after 22:00.", ...NB_POS },
  { id: "nb-16", category: "notice", title: "Miller's Freight", body: "Bertram pays coin for wheat sacks carried between East Dock and Mill Gate.", ...NB_POS },
  { id: "nb-17", category: "notice", title: "Bridge Arch Survey", body: "Marcus inspected canal keystones—safe for loaded handcarts up to half a ton.", ...NB_POS },
  { id: "nb-18", category: "notice", title: "Apothecary Herbs", body: "Elara pays 4g per fresh lavender or bog-reed bundle before dusk.", ...NB_POS },
  { id: "nb-19", category: "notice", title: "Archery Scoreboard", body: "Rowan holds the Garrison record: nine center hits inside thirty seconds.", ...NB_POS },
  { id: "nb-20", category: "notice", title: "Tavern Dice Stakes", body: "Barnaby guarantees balanced bone dice at The Rusty Flagon back table.", ...NB_POS },
  { id: "nb-21", category: "notice", title: "Rooftop Cats", body: "Citizens are reminded shingles are slick after mist—leave gutter chases to cats.", ...NB_POS },
  { id: "nb-22", category: "notice", title: "Sewer Grate Lock", body: "East Sump storm hatch sticks in damp weather; watchman key required.", ...NB_POS },
  { id: "nb-23", category: "notice", title: "Emporium Inventory", body: "Valeria restocks quiver arrows, sulfur flares, and salted rations every sunrise.", ...NB_POS },
  { id: "nb-24", category: "notice", title: "Watch Shift Change", body: "Corporal Doran patrols Mill Road mornings and rests at the barracks duskward.", ...NB_POS },
  { id: "nb-25", category: "notice", title: "Pigeon Feed Permit", body: "Scatter oats on flagstone plazas only—never atop drying laundry lines!", ...NB_POS },
  { id: "nb-26", category: "notice", title: "Bathhouse Cedar Evening", body: "Halden drops eucalyptus oils in the warm basin every sixth bell.", ...NB_POS },
  { id: "nb-27", category: "notice", title: "Old Finn's Weather Eye", body: "High gulls mean fair winds from the docks; low frogs mean canal fog.", ...NB_POS },
  { id: "nb-28", category: "notice", title: "Pip's Parcel Run", body: "Fastest courier in Havenhold guarantees same-hour delivery inside the walls.", ...NB_POS },
  { id: "nb-29", category: "notice", title: "Pawnbroker Appraisal", body: "Silas Vane buys strange shards and dented brass by weight—no questions ink'd.", ...NB_POS },
  { id: "nb-30", category: "notice", title: "Artisan Joinery", body: "Clara fits custom oak tables and cellar chests for new Hearthstone freeholds.", ...NB_POS },
  { id: "nb-31", category: "notice", title: "Floor Bell Signal", body: "Three deep brass tolls announce high collapse risk beyond the sanctuary gates.", ...NB_POS },
  { id: "nb-32", category: "notice", title: "Music by the Quayside", body: "Lyric strums sea ballads outside The Rusty Flagon whenever sunset turns copper.", ...NB_POS },
];
