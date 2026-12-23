// Map data files some businesses under the wrong heading: a bank as a cooking school, a drain company as an
// arcade, cannabis shops as art supplies. These aren't things to do, are for adults only, or have closed, so
// lists, search and the map leave them out. Their own pages still open, so nobody's saved link breaks.
// Checked by name on Dec 23, 2026. Anything unclear stays listed.
export const NOT_LISTED = new Set([
  "spot_4d16ae1bc9374100", // 9Round Kickboxing Fitness, London northwest: its own site says it closed
  "tor_osm_206537965bd749e2", // HAMS - Lakeshore Booking Centre
  "tor_osm_3518fd89befe48c1", // Ryding Regency Meat Packers
  "tor_osm_8b60b57eca5442db", // Meridian Banquet Hall
  "tor_osm_e37e09756e2c4048", // BMO Training Ground
  "tor_osm_584d99623dd94a4c", // Weddings by Studio V
  "tor_osm_365ad66604054350", // Live Nation Canada
  "tor_osm_e7f0994695624bca", // Karma Casting
  "tor_osm_5f4ed9ebdc854b3d", // Telejet Music Studio
  "tor_osm_f3fdf7c4d1ec45dd", // Canadian Academy of Recording Arts & Sciences
  "tor_osm_1d4eea29c8094f38", // Radio
  "tor_osm_a3a2994b77af4a09", // Bach, Beijing n Broadway concert Jan 14th 2018
  "tor_osm_c8d38ee4b0d4400c", // TOLive Rentals
  "tor_osm_ff714ff74dc14805", // Canadian Country Music Association
  "tor_osm_bcf5a10ae7e94838", // Mardi Gras Events
  "tor_osm_842c186051b14f91", // Yamaha Canada
  "tor_osm_1b6a56d1aa3c42a9", // Rembrandt Banquet Halls
  "tor_osm_0a9ed51615284fab", // The Silver Dollar Room
  "tor_osm_7f810f1ae3ae4e29", // The Stop
  "tor_osm_291ca4b0fd2a4999", // Premier Introductions
  "tor_osm_e88c637d1b764539", // Tokyo Smoke 2577 Yonge
  "tor_osm_9813f5a2b23a41a5", // Tokyo Smoke 1031 Pape Ave
  "tor_osm_307e2865b7454c03", // Tokyo Smoke 1819 Avenue Rd
  "tor_osm_d80df4a9cf8341c2", // Tokyo Smoke North York Empress Walk
  "tor_osm_33653feb1d944443", // Charm Cuisine and Souvenirs
  "tor_osm_f38772d5237c45cb", // Hometex.ca
  "tor_osm_e90ee4052a6c4cca", // Lakeshore Yacht Club
  "tor_osm_58945f4b57d7468d", // Queen City Yacht Club
  "tor_osm_1f1998163e354994", // Spearment Rhino Gentlemen's Club
  "tor_osm_aa664a57d11045ef", // Club Paradise
  "tor_osm_90374220a8b44a9b", // The Big Bop: Kathedral, Reverb & Holy Joes
  "tor_osm_b7b2d9c5122948cc", // Sound Academy - the Docks Night Club
  "tor_osm_334552db495d4c28", // The Guvernment - FINAL Destination
  "tor_osm_70d06f6ea9d74b44", // Peterson Literary Fund
  "tor_osm_eb8784832d1143f2", // Canada Post
  "tor_osm_3f42260d2dd94437", // IKEA Canada
  "tor_osm_7652f8499af242b3", // Metronome Canada
  "tor_osm_5a03ed7af3724208", // Musee Royal de I'Ontario
  "tor_osm_ca041593ad884aea", // STACKLAB
  "tor_osm_3beca90e0d7b4ef7", // A Nerd's World
  "tor_osm_09f62f390e944532", // Canada's Sports Hall of Fame
  "tor_osm_7bc3787b6683472b", // Modern Aesthetic College
  "tor_osm_88dd3cd3b4904cad", // Singing Studio of Deborah Staiman
  "tor_osm_74a5caeb1f944227", // Rosedale Heights School of the Arts
  "tor_osm_73a8bb5ac8654fac", // Wexford Collegiate School for the Arts
  "tor_osm_5abea87b280343bc", // TFS - Canada's International School
  "tor_osm_b12c24d2fc0341d6", // Broad View French Montessori School
  "tor_osm_bfb0f156517f44ea", // Reliable Peso Remittance
  "tor_osm_8eae88ccdc1b45f4", // Snout Academics
  "tor_osm_95b65fc603f54e46", // Adults Only Video
  "tor_osm_9022d2cc56e94e1e", // Sunrise Record Distributors
  "tor_osm_0a8574ad7a0444e2", // Class One Record Promotions
  "tor_osm_9104b1fe067e4b4b", // Threshold Aviation
  "tor_osm_b36e334b5e04472d", // Out of the Park Sports
  "tor_osm_b912789f9e0a45db", // Technically Yours
  "tor_osm_1609818cdd7749c8", // Bendale Pool
  "tor_osm_157a1715787847d5", // 416 Tactical Supply
  "tor_osm_eade179688674087", // Barbecues Galore
  "tor_osm_d69f8631aa934a5a", // Dickson Barbeque Centre
  "tor_osm_206b0c4dbf5a4ebf", // Southport Outdoor Living
  "tor_osm_4b22073862934668", // A 1 Small Engine Shop
  "tor_osm_69a60afe307646a6", // Sobie's BBQ
  "tor_osm_0909e78979e04686", // Windfield Farms
  "tor_osm_873ecf099053472b", // Alpine Lawn & Garden Equipment
  "tor_osm_176e8acb22d445f5", // House of Contractors
  "tor_osm_2731b0ba465944a7", // AMC for Healthy Cooking
  "tor_osm_463490ca54ba4c60", // President's Choice Financial
  "tor_osm_afd269eba27c4f48", // CJ Drain & Plumbing (Scarborough)
  "tor_osm_3596deab61e64d85", // Bram Rose Square
  "tor_osm_51c7a0dba02c4574", // Garden Club of Toronto
  "tor_osm_ff13768639cf4ec7", // AAA Gates' Wildlife Control
  "tor_osm_38195cc83c1f4f9b", // Toronto Aquariums
  "tor_osm_eb4ba3bcd0334bef", // Toronto Aquarium Service
  "tor_osm_cc44da15c1a14c44", // WOW 1 DAY PAINTING Scarborough
  "tor_osm_d0f1c177f6da423a", // Loveworld Publishing Canada
  "tor_osm_564f83629ebd41ae", // Shoppers Drug Mart Omnimax Theatre
  "tor_osm_a4af39ae904a41ec", // Beach Area, Toronto
  "tor_osm_6365610fb3ec469e", // The Beaches
  "tor_osm_cd92834767f1419c", // Modern Golf Downtown Toronto
  "tor_osm_9b9fb8ef9bde4900", // University of Toronto Pontifical Institute
  "tor_osm_9ee4120bb4844458", // Centennial College
  "tor_osm_7f21952cf0104f72", // Board Game Library
  "tor_osm_3989c1ad55df4a4f", // Faston Logistics
  "tor_osm_c512fff3fc244314", // Art and Mirror Installation Services
  "tor_osm_fb942d04287e4482", // Circle Crates and Fabrications
  "tor_osm_1ebfed21770245be", // Liaison College at Toronto
  "tor_osm_ecbfa13a9c7a476d", // Penguin Random House Canada
  "tor_osm_44411b42b73340f8", // Canadian Booksellers Assoc
  "tor_osm_7bdb7adfb36542ff", // Pegah Book Distribution
  "tor_osm_c443b502fc7f4cca", // Habib Imports and Exports
  "tor_osm_f4d82ce80bad4f45", // Fourth Floor Distribution
  "tor_gym_4122f8bb9c074904", // SCOREGolf
  "tor_gym_c14200d0d29b4b6a", // WIPEOUTRUN
  "tor_gym_f8e98634a7dc4d93", // Canada Post
  "tor_gym_0577bb2519e147fa", // Scadding Court Commercial Kitchen
  "tor_gym_0682095650ac4925", // Crumbl - The Well
  "tor_gym_c986231f001c456d", // BLACK BAY STREET
  "tor_gym_0419e155a79b4157", // Canada Company
  "tor_gym_e4010d6227914559", // Cryomend
  "tor_gym_d2df6fff81f84a2e", // Potent Fat Fighter
  "tor_gym_c269d5c5de6342a9", // Camp White Pine
  "tor_gym_b342b69608e54853", // The Care Guide
  "tor_gym_7c43a775d0ca4a6f", // Off-Road.ca
  "tor_gym_05f5f87e06eb44c7", // Oakbay Think Tank
  "tor_gym_ffbfa1c483594d12", // AccessPoint on Danforth
  "tor_gym_7a82964a4a3948c7", // Rexdale Community Health Centre
  "tor_gym_6e8b0a8a4ae545a7", // Scarborough Centre For Healthy Communities
  "tor_gym_98f40a75309e49fc", // Scarborough Centre for Healthy Communities
  "tor_gym_077f5caf136f4f15", // Yonge-Steeles Family Wellness Centre
  "tor_gym_75a27399f5574478", // easyfinancial Services
  "tor_gym_31b3530c604249b7", // Na Sha Spa
  "tor_gym_0b5b6f86936c4a3c", // Mademoiselle Spa
  "tor_gym_8a9fd036b32846fb", // Toronto Go-Getters Toastmasters
  "tor_gym_ab68fa1ec1774158", // Superior Mover
  "tor_gym_8ecf5145aea04a79", // Superior Mover
  "tor_gym_2669c6502a824f4d", // Superior Mover
  "tor_gym_445ac5f040154496", // Superior Mover
  "tor_gym_5847cf93c54d4137", // Rockford Holdings-Pool
  "tor_gym_f84c6cdb84884ab7", // Dixie X-Ray Associates
  "tor_gym_b6cf2eeb99d44856", // H2o Flo Colonics in Toronto
  "tor_gym_c92120f5fb71477c", // Roots x Douglas Coupland Store
  "tor_gym_a59e5399d47744b5", // Canada Foosball Shop
  "tor_gym_37146074e1cc4855", // BioNektar
  "tor_gym_54922c08355e4c84", // Radisson Suite Hotel Toronto Airport
  "tor_gym_9ce219fb3fef4834", // Canada Basketball
  "tor_gym_7c90d30984534f35", // York University TD Community Engagement Centre
  "tor_gym_9ac56ec114214936", // WW (Weight Watchers)
  "tor_gym_e80971ddbf02409a", // Vistas Psychotherapy & Wellness
  "tor_gym_59cbd01dad154596", // Your House Clinic
  "tor_sty_bf091192cc6440af", // HODL Bitcoin ATM - Dollar Zone
  "tor_sty_33254138a346462e", // Hanky Panky-A Boutique for Lovers
  "tor_eat_21538e13ea06484a", // TWI Foods Inc
  "tor_eat_90bb89f0c6b9417b", // Qzina Specialty Foods Inc
  "tor_eat_e0ad5f7a5ae14040", // Office Coffee Solutions
  "tor_eat_fe51ffd9f38c4a3e", // HotBox Cannabis Shop & Lounge
  "tor_eat_ef73900a03db485e", // Sunshine Bar & Restaurant Supply
  "tor_eat_dd8dc5ef66304c99", // A - Z Housing Solutions
  "tor_eat_dd7e9e7dc6124bb0", // abbeyWood Moving & Storage, Inc.
  "tor_eat_40b387a5e7664ccd", // Tradition Fine Foods Ltd
  "tor_osm_fd168dc679f64ba9", // Pie in the Sky: rents studios to film crews, not a live music venue
  "tor_osm_535dcc69ed0c49a2", // Moe's Tavern: no such venue at that address, and the pin is elsewhere
  "tor_eat_38cea5cec44043ba", // Pardon Services Canada
  "tor_eat_e8fe29cb563d4399", // Dc Electrical Services
  "tor_eat_977c44b87bae45a8", // CMS Ontario Ltd
  "tor_eat_30d9c321998b4af8", // American Express Lounge, Lake Shore: a cardholder perk inside a venue
  "tor_eat_9be12f2e208c4344", // American Express Lounge, Simcoe St: the same
  "tor_eat_9f831c0a8d254d25", // Imperial Coffee and Services: supplies offices
  "tor_eat_27a173b52b4446e9", // Weston Bakeries Ltd: factory
  "tor_eat_5045d600fa1d42f5", // Wholesome Harvest Baking Ltd: factory
  "tor_eat_87c33e4019f94fad", // Canbe Foods Inc: food manufacturer
  "tor_eat_d6ba18b8bbfe44fb", // Joriki Inc: drinks factory
  "tor_eat_2791643b766c4252", // Tokyo Smoke, Queen St W: cannabis shop
  "tor_eat_3ba6c36933b0447c", // BellHopCigars.com: tobacco shop
  "tor_eat_5b278a881bc2488b", // Flash on Church: strip club
]);
