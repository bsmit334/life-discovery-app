// Local places and programs for side hustles, checked on each place's own site or an official
// page on Dec 21, 2026. Hours and prices change: every entry links to its source so people can check.
import type { LocalLists } from "./types";

export const LOCAL: LocalLists = {
  scrap: {
    title: "Scrap yards that buy from the public",
    byCity: {
      london: [
        { name: "London Salvage & Trading Co.", address: "333 Egerton St", url: "https://www.londonsalvage.com/prices/", note: "Posts its yard prices online, so you can check before you drive over." },
        { name: "John Zubick Ltd", address: "105 Clarke Rd", url: "https://www.zubicks.com/", note: "Family yard in business since 1946. Open weekdays and Saturday mornings." },
        { name: "AIM Recycling London", address: "2009 Gore Rd", url: "https://www.aim-recycling.com/on/london", note: "Public yard that buys ferrous and non-ferrous metal." },
        { name: "Specialized Recycling", address: "561 Horton St E", url: "https://specializedrecycling.com/pricing-guide/", note: "Publishes a pricing guide. Listed prices assume larger loads, so ask what they pay for small ones." },
      ],
      toronto: [
        { name: "Canada Iron & Metal", address: "3534 Dundas St W", url: "https://www.canadairon.com/", note: "Open to the public since 1937, near Jane and Dundas." },
        { name: "CMI public scrap yard", address: "129 Fenmar Dr, North York", url: "https://www.combinedmetal.com/public-scrap-yard-toronto/", note: "No minimum. Bring photo ID to open an account." },
        { name: "DMS Metals", address: "48 North Queen St, Etobicoke", url: "https://www.dmsmetals.ca/public-yards/", note: "Public yard, pays cash or cheque." },
        { name: "Super Metal Recycling", address: "424 Birchmount Rd, Scarborough", url: "https://supermetalrecycling.com/public/", note: "Public yard at the south entrance. Call for prices." },
        { name: "Quick Scrap Metal", address: "407 Rexdale Blvd, Etobicoke", url: "https://quickscrapmetal.com/", note: "Open Sundays. Bring ID." },
      ],
    },
  },
  empties: {
    title: "Where to return empties",
    byCity: {
      london: [
        { name: "The Beer Store: find a return location", url: "https://www.thebeerstore.ca/return-empties/empty-returns-operations", note: "Store finder for Beer Stores and authorized return points. Most grocery stores send you here instead of taking empties." },
        { name: "London Salvage & Trading Co.", address: "333 Egerton St", url: "https://www.londonsalvage.com/prices/", note: "Pop cans have no deposit in Ontario, but clean aluminum cans sell by the pound at scrap yards." },
      ],
      toronto: [
        { name: "The Beer Store: find a return location", url: "https://www.thebeerstore.ca/return-empties/empty-returns-operations", note: "Store finder. New Toronto locations opened in 2026 on Kingston Rd (Scarborough) and Don Mills Rd (North York)." },
        { name: "CMI public scrap yard", address: "129 Fenmar Dr, North York", url: "https://www.combinedmetal.com/public-scrap-yard-toronto/", note: "Takes clean pop and food cans by weight." },
      ],
    },
  },
  sneakers: {
    title: "Sneaker and streetwear shops that buy or consign",
    byCity: {
      london: [
        { name: "N4E1 (Not4Every1)", address: "345 Talbot St", url: "https://n4e1official.com/", note: "Downtown streetwear and sneaker shop. Ask in store whether they're buying or consigning right now." },
        { name: "Vibn", address: "CF Masonville Place, upper level", url: "https://www.shopvibn.com/", note: "Sneakers, streetwear and vintage. Good for checking what sells locally." },
      ],
      toronto: [
        { name: "Heatcheck Toronto", address: "442 Queen St W", url: "https://www.shopheatcheck.ca/pages/sell-to-us", note: "Buys sneakers and streetwear for cash or credit. Message them first." },
        { name: "Fashionably Yours", address: "707 Queen St W", url: "https://fashionablyyours.com/en-us/pages/fashionably-yours-consignment-details", note: "Designer and streetwear consignment. Sellers get 50 to 70%." },
      ],
    },
  },
  games: {
    title: "Game shops that buy and trade",
    byCity: {
      london: [
        { name: "Game Cycle London", address: "79 Wharncliffe Rd S", url: "https://www.gclw.ca/", note: "Independent since 2013. Buys, sells and trades games and consoles." },
        { name: "Jumbo Video Microplay", address: "1080 Adelaide St N", url: "https://jumbovideomicroplay.com/pages/frequently-asked-questions", note: "Buy, sell and trade. Sellers must be 18+ with Ontario photo ID." },
        { name: "The Beat Goes On", address: "1120 Wellington Rd S", url: "https://beatgoeson.com/apps/frequently-asked-questions", note: "Buys games, consoles and vinyl. Store credit is worth more than cash." },
      ],
      toronto: [
        { name: "A & C Games", address: "452 Spadina Ave", url: "https://acgamesonline.com/pages/trade-ins", note: "Retro games. Walk-in trades up to 5 items, bigger lots by appointment. 18+ with ID." },
        { name: "Retro Game Bros", address: "4385 Sheppard Ave E, Unit 12", url: "https://www.retrogamebros.ca/", note: "Trade-ins in Scarborough. 18+ with ID." },
        { name: "Retro Quest", address: "2060 Sheppard Ave E", url: "https://www.retroquest.ca/", note: "Buys and trades in store." },
        { name: "Last Gen Video Games", address: "222 Spadina Ave, Unit 117B", url: "https://lastgen.ca/", note: "Cash or credit for games." },
      ],
    },
  },
  makers: {
    title: "Free or cheap places to learn and make",
    byCity: {
      london: [
        { name: "London Public Library: The Labs", address: "Central Library, 251 Dundas St, 2nd floor", url: "https://www.lpl.ca/services-spaces/featured-spaces/labs", note: "Free with a card: recording studio, media lab with green screen, sewing, Cricut. 3D printing is $2 plus 10 cents a gram." },
        { name: "London Public Library online courses", url: "https://www.lpl.ca/books-digital/learning-courses", note: "Free LinkedIn Learning with your library card." },
        { name: "London Community Woodshop", address: "195 Horton St E", url: "https://www.londonwoodshop.ca/", note: "Paid memberships and classes. London's public woodshop." },
        { name: "Forest City Gallery Media Collaboratory", address: "1025 Elias St", url: "https://www.forestcitygallery.com/collaboratory", note: "iMac with Adobe and a DSLR. Thursdays 3 to 7, $5 suggested." },
      ],
      toronto: [
        { name: "TPL Digital Innovation Hubs", address: "13 branches, incl. Toronto Reference Library, 789 Yonge St", url: "https://tpl.ca/using-the-library/computer-services/digital-innovation-services/digital-innovation-hubs/", note: "Free with a card: 3D printers, drawing tablets, Arduino and Raspberry Pi." },
        { name: "TPL eLearning", url: "https://tpl.ca/elearning/", note: "Free LinkedIn Learning, O'Reilly and a small business learning path." },
        { name: "Hacklab.TO", address: "1677 St Clair Ave W", url: "https://hacklab.to/", note: "Free public open house Tuesdays from 6 pm." },
        { name: "Toronto Tool Library", address: "192 Spadina Ave", url: "https://torontotoollibrary.com/", note: "Borrow tools for a yearly fee instead of buying them. Also runs workshops." },
      ],
    },
  },
  studios: {
    title: "Free creator studios",
    byCity: {
      london: [
        { name: "London Public Library: Media Lab and Recording Studio", address: "251 Dundas St, 2nd floor", url: "https://www.lpl.ca/services-spaces/featured-spaces/labs", note: "Green screen, iMac with Adobe, recording studio. Book up to a week ahead, 2 hours a day, ages 13+." },
      ],
      toronto: [
        { name: "TPL Audio Visual Studios", address: "Toronto Reference, North York Central, Fort York and more", url: "https://tpl.ca/using-the-library/computer-services/digital-innovation-services/recording-studios/", note: "Green screen, cameras, lights, mics, Logic and Final Cut. Free with a card, 2 hours a day. Book by phone." },
      ],
    },
  },
  business: {
    title: "Free help starting a small business",
    byCity: {
      london: [
        { name: "London Small Business Centre", address: "900 King St, Unit 17", url: "https://www.sbcentre.ca/", note: "Free advising. Runs Starter Company Plus (grants up to $5,000, 18+) and Summer Company (up to $3,000, ages 15 to 29)." },
        { name: "City of London business licences", url: "https://london.ca/business-development/business-licences", note: "Check whether your type of business needs a licence." },
      ],
      toronto: [
        { name: "Toronto Small Business Enterprise Centre", address: "Scarborough and North York Civic Centres", url: "https://www.toronto.ca/business-economy/small-businesses-startups/small-business-support/", note: "Free consultations and business plan reviews." },
        { name: "City of Toronto business licence types", url: "https://www.toronto.ca/business-economy/business-regulations/licence-types/", note: "Check whether your type of business needs a licence." },
      ],
    },
  },
  markets: {
    title: "Markets to sell at",
    byCity: {
      london: [
        { name: "The Market at Western Fair District", address: "900 King St", url: "https://themarketwfd.com/vendor-application/", note: "Year-round weekend market. Vendors apply, open both days and carry $2M liability insurance." },
        { name: "Covent Garden Farmers' Market", address: "130 King St", url: "https://coventmarket.com/event-rentals/", note: "Producer-only: you must make what you sell. Seasonal application deadlines." },
      ],
      toronto: [
        { name: "Toronto Flea", address: "Ashbridge Estate, 1444 Queen St E", url: "https://torontoflea.com/become-a-vendor", note: "Vintage and handmade only. New season dates come out in January." },
        { name: "Toronto Artisan Market", address: "Trinity Bellwoods and other parks", url: "https://www.torontoartisan.com/apply-here.html", note: "Handmade only. 2026 booth fee was $145 plus HST." },
        { name: "Queen St Marketplace", address: "Trinity Bellwoods, Kew Gardens and more", url: "https://www.queenstmarketplace.com/vendor-application1", note: "Has a cheaper beginner booth rate." },
        { name: "Antiques at St. Lawrence Market", address: "92 Front St E", url: "https://www.stlawrencemarket.com/events/event_detail/859/Antiques%20at%20St.%20Lawrence%20Market", note: "Sundays, except the last Sunday of the month. Good for learning what vintage really sells for." },
      ],
    },
  },
  gamedev: {
    title: "Game dev communities",
    byCity: {
      london: [
        { name: "LoJam (London Game Jam)", address: "TechAlliance, 333 Dufferin Ave", url: "https://itch.io/jam/lojam-2026", note: "Week-long yearly jam. $5 in person or free online. Watch for the 2027 date." },
        { name: "London Ontario Unity User Group", url: "https://www.meetup.com/london-ontario-unity-user-group/", note: "Monthly meetups at TechAlliance." },
        { name: "Fanshawe Game Design", url: "https://www.fanshawec.ca/programs/vgd2-game-design/next", note: "If a first game turns into a career plan." },
      ],
      toronto: [
        { name: "TOJam", url: "https://www.tojam.ca/", note: "Free 3-day game jam, usually in May." },
        { name: "Hand Eye Society", url: "https://www.handeyesociety.com/", note: "Indie game nonprofit. Runs the Torontron arcade cabinets and game submissions." },
        { name: "InterAccess", address: "32 Lisgar St", url: "https://www.interaccess.org/", note: "Electronics and game arts workshops and nights." },
      ],
    },
  },
  tech: {
    title: "Tech meetups and help",
    byCity: {
      london: [
        { name: "TechAlliance of Southwestern Ontario", address: "333 Dufferin Ave, Unit A", url: "https://www.techalliance.ca/", note: "Free coaching if your project turns into a tech startup." },
        { name: "London Public Library online courses", url: "https://www.lpl.ca/books-digital/learning-courses", note: "Free LinkedIn Learning for web, design and coding courses." },
      ],
      toronto: [
        { name: "TorontoJS", url: "https://www.meetup.com/torontojs/", note: "Monthly JavaScript talks. Friendly to beginners." },
        { name: "Toronto Stack Exchange", address: "Creeds Coffee Bar, 450 Dupont St", url: "https://www.torontostack.exchange/", note: "Free, beginner-friendly coding meetup on Saturday afternoons." },
        { name: "Python Toronto", url: "https://www.meetup.com/python-toronto/", note: "Python meetups and talks." },
      ],
    },
  },
};
