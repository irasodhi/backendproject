/**
 * 6-Factor Multi-Attribute AI Similarity Match Engine
 */

export const RECOGNIZED_BRANDS = [
  "apple", "iphone", "ipad", "macbook", "airpods", "nike", "adidas", "puma",
  "dell", "xps", "hp", "lenovo", "thinkpad", "asus", "acer", "sony", "samsung",
  "galaxy", "casio", "g-shock", "fossil", "titan", "boat", "noise", "fastrack",
  "wildcraft", "skybags", "american tourister", "jbl", "oneplus", "google", "pixel",
  "kindle", "logitech", "bose", "anker", "stanley", "hydro flask", "tupperware"
];

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "in", "on", "at", "to", "for", "of", "with",
  "my", "lost", "found", "near", "left", "please", "is", "was", "it", "this",
  "that", "there", "i", "me", "by", "from", "inside", "outside", "around", "has",
  "have", "had", "item", "something", "someone", "color", "brand", "model"
]);

export const ZONE_ADJACENCY = {
  "Library": ["Main Block", "Laboratory", "Admin Block"],
  "Main Block": ["Library", "Cafeteria", "Admin Block", "Auditorium", "Laboratory"],
  "Cafeteria": ["Main Block", "Hostel", "Sports Complex"],
  "Hostel": ["Cafeteria", "Sports Complex", "Parking"],
  "Sports Complex": ["Hostel", "Cafeteria", "Parking"],
  "Parking": ["Sports Complex", "Auditorium", "Main Block", "Hostel"],
  "Auditorium": ["Main Block", "Parking", "Admin Block"],
  "Laboratory": ["Library", "Main Block"],
  "Admin Block": ["Main Block", "Library", "Auditorium"]
};

export const CATEGORY_CORRELATION = {
  "Wallets": ["ID Cards", "Accessories"],
  "ID Cards": ["Wallets", "Accessories", "Books"],
  "Accessories": ["Wallets", "Clothing", "Electronics"],
  "Clothing": ["Accessories", "Bags"],
  "Bags": ["Accessories", "Clothing"],
  "Electronics": ["Accessories"],
  "Books": ["ID Cards"]
};

export function getColorSimilarity(color1, color2) {
  if (!color1 || !color2) return 0.2;
  const c1 = color1.toLowerCase().trim();
  const c2 = color2.toLowerCase().trim();

  if (c1 === c2) return 1.0;

  const COLOR_FAMILIES = {
    black: ["grey", "dark grey", "charcoal", "black"],
    grey: ["black", "charcoal", "silver", "white"],
    white: ["silver", "cream", "beige", "grey", "white"],
    blue: ["navy", "sky blue", "cyan", "teal", "blue"],
    red: ["maroon", "burgundy", "crimson", "pink", "rose", "red"],
    green: ["olive", "mint", "dark green", "teal", "emerald", "green"],
    brown: ["tan", "beige", "khaki", "chocolate", "brown"],
    yellow: ["gold", "orange", "mustard", "amber", "yellow"]
  };

  for (const key in COLOR_FAMILIES) {
    const fam = COLOR_FAMILIES[key];
    if (fam.includes(c1) && fam.includes(c2)) {
      return 0.75;
    }
  }

  if ((c1 === "black" && c2 === "navy") || (c1 === "navy" && c2 === "black")) return 0.65;
  if ((c1 === "brown" && c2 === "black") || (c1 === "black" && c2 === "brown")) return 0.40;
  if ((c1 === "white" && c2 === "transparent") || (c2 === "white" && c1 === "transparent")) return 0.60;

  return 0.0;
}

export function getCategorySimilarity(cat1, cat2, item1 = null, item2 = null) {
  if (!cat1 || !cat2) return 0;
  const c1 = cat1.trim();
  const c2 = cat2.trim();
  if (c1 === c2) {
    if (c1 === "Electronics" && item1 && item2) {
      const t1 = (item1.electronicType || item1.subcategory || "").toLowerCase().trim();
      const t2 = (item2.electronicType || item2.subcategory || "").toLowerCase().trim();
      const name1 = (item1.itemName || "").toLowerCase();
      const name2 = (item2.itemName || "").toLowerCase();

      function getDeviceClass(typeStr, nameStr) {
        const s = `${typeStr} ${nameStr}`;
        if (s.includes("laptop") || s.includes("macbook") || s.includes("thinkpad") || s.includes("notebook") || s.includes("xps")) return "laptop";
        if (s.includes("phone") || s.includes("smartphone") || s.includes("iphone") || s.includes("galaxy") || s.includes("mobile") || s.includes("oneplus") || s.includes("pixel")) return "phone";
        if (s.includes("headphone") || s.includes("earbud") || s.includes("airpod") || s.includes("tws") || s.includes("earphone") || s.includes("airdopes")) return "audio";
        if (s.includes("tablet") || s.includes("ipad") || s.includes("tab")) return "tablet";
        if (s.includes("watch") || s.includes("smartwatch") || s.includes("fitness")) return "watch";
        if (s.includes("charger") || s.includes("cable") || s.includes("adapter") || s.includes("power bank")) return "power";
        if (s.includes("calculator") || s.includes("casio")) return "calculator";
        if (s.includes("usb") || s.includes("drive") || s.includes("hard disk") || s.includes("ssd")) return "storage";
        return null;
      }

      const d1 = getDeviceClass(t1, name1);
      const d2 = getDeviceClass(t2, name2);

      if (d1 && d2) {
        if (d1 === d2) return 1.0;
        if ((d1 === "laptop" && d2 === "power") || (d2 === "laptop" && d1 === "power")) return 0.70;
        if ((d1 === "phone" && d2 === "audio") || (d2 === "phone" && d1 === "audio")) return 0.70;
        return 0.45;
      }
    }
    return 1.0;
  }

  if (CATEGORY_CORRELATION[c1] && CATEGORY_CORRELATION[c1].includes(c2)) return 0.55;
  if (CATEGORY_CORRELATION[c2] && CATEGORY_CORRELATION[c2].includes(c1)) return 0.55;

  return 0.0;
}

export function getZoneSimilarity(zone1, zone2) {
  if (!zone1 || !zone2) return 0.15;
  const z1 = zone1.trim();
  const z2 = zone2.trim();

  if (z1.toLowerCase() === z2.toLowerCase()) return 1.0;

  if (ZONE_ADJACENCY[z1] && ZONE_ADJACENCY[z1].includes(z2)) return 0.75;
  if (ZONE_ADJACENCY[z2] && ZONE_ADJACENCY[z2].includes(z1)) return 0.75;

  const hops1 = ZONE_ADJACENCY[z1] || [];
  for (const neighbor of hops1) {
    if (ZONE_ADJACENCY[neighbor] && ZONE_ADJACENCY[neighbor].includes(z2)) {
      return 0.45;
    }
  }

  if (z1.toLowerCase().includes(z2.toLowerCase()) || z2.toLowerCase().includes(z1.toLowerCase())) {
    return 0.85;
  }

  return 0.20;
}

export function getDateSimilarity(date1, date2) {
  if (!date1 || !date2) return 0.5;
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  const diffDays = Math.abs(Math.floor((d1 - d2) / (1000 * 60 * 60 * 24)));

  if (diffDays === 0) return 1.0;
  if (diffDays === 1) return 0.90;
  if (diffDays <= 3) return 0.75;
  if (diffDays <= 7) return 0.50;
  if (diffDays <= 14) return 0.30;
  if (diffDays <= 30) return 0.15;

  return 0.05;
}

export function tokenizeText(text) {
  if (!text) return [];
  const clean = text.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
  return clean.split(/\s+/).filter(w => w.length > 1 && !STOP_WORDS.has(w));
}

function levenshteinDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function getFuzzyTokenSimilarity(t1, t2) {
  if (t1 === t2) return 1.0;
  const maxLen = Math.max(t1.length, t2.length);
  if (maxLen < 4) return 0;
  const dist = levenshteinDistance(t1, t2);
  const sim = 1 - dist / maxLen;
  return sim >= 0.72 ? sim : 0;
}

export function getItemNameSimilarity(name1, name2) {
  if (!name1 || !name2) return { score: 0, sharedTokens: [], brandMatch: null };
  const n1 = name1.toLowerCase().trim();
  const n2 = name2.toLowerCase().trim();

  if (n1 === n2) {
    return { score: 1.0, sharedTokens: tokenizeText(n1), brandMatch: null };
  }

  const tokens1 = tokenizeText(n1);
  const tokens2 = tokenizeText(n2);

  if (tokens1.length === 0 || tokens2.length === 0) {
    return { score: 0.1, sharedTokens: [], brandMatch: null };
  }

  const shared = tokens1.filter(t => tokens2.includes(t));
  let fuzzySum = 0;
  const fuzzyMatched = [];
  for (const t1 of tokens1) {
    if (tokens2.includes(t1)) {
      fuzzySum += 1;
    } else {
      let best = 0;
      for (const t2 of tokens2) {
        const s = getFuzzyTokenSimilarity(t1, t2);
        if (s > best) best = s;
      }
      if (best > 0) {
        fuzzySum += best;
        fuzzyMatched.push(t1);
      }
    }
  }
  let brandMatch = null;

  for (const brand of RECOGNIZED_BRANDS) {
    if (n1.includes(brand) && n2.includes(brand)) {
      brandMatch = brand.toUpperCase();
      break;
    }
  }

  const substringMatch = n1.includes(n2) || n2.includes(n1);
  const unionSize = new Set([...tokens1, ...tokens2]).size;
  const jaccard = unionSize > 0 ? Math.min(1.0, fuzzySum / unionSize) : 0;
  let baseScore = jaccard;

  if (brandMatch) {
    baseScore = Math.min(1.0, baseScore + 0.40);
  }
  if (substringMatch) {
    baseScore = Math.min(1.0, baseScore + 0.35);
  }

  return {
    score: Math.min(1.0, Math.max(0, baseScore)),
    sharedTokens: [...new Set([...shared, ...fuzzyMatched])],
    brandMatch: brandMatch
  };
}

export function getDescriptionSimilarity(desc1, desc2) {
  if (!desc1 || !desc2) return { score: 0, keywords: [] };
  const tokens1 = tokenizeText(desc1);
  const tokens2 = tokenizeText(desc2);

  if (tokens1.length === 0 || tokens2.length === 0) {
    return { score: 0, keywords: [] };
  }

  const shared = tokens1.filter(w => tokens2.includes(w));
  const uniqueShared = [...new Set(shared)];
  const unionSize = (new Set([...tokens1, ...tokens2])).size;

  const jaccard = unionSize > 0 ? shared.length / unionSize : 0;
  const keyFeatures = ["charger", "zipper", "case", "screen", "strap", "logo", "sticker", "leather", "bottle", "key", "card", "macbook", "pro", "pocket"];
  const matchedFeatures = uniqueShared.filter(w => keyFeatures.includes(w));
  const featureBonus = Math.min(0.35, matchedFeatures.length * 0.12);

  const finalScore = Math.min(1.0, jaccard + featureBonus);

  return {
    score: finalScore,
    keywords: uniqueShared
  };
}

export function calculateMatchScore(targetItem, candidateItem) {
  const nameResult = getItemNameSimilarity(targetItem.itemName, candidateItem.itemName);
  const namePts = nameResult.score * 25.0;

  const catScore = getCategorySimilarity(targetItem.category, candidateItem.category, targetItem, candidateItem);
  const catPts = catScore * 20.0;

  const locScore = getZoneSimilarity(targetItem.zone, candidateItem.zone);
  const locPts = locScore * 20.0;

  const colorScore = getColorSimilarity(targetItem.color, candidateItem.color);
  const colorPts = colorScore * 15.0;

  const dateScore = getDateSimilarity(targetItem.date, candidateItem.date);
  const datePts = dateScore * 10.0;

  const descResult = getDescriptionSimilarity(targetItem.description, candidateItem.description);
  const descPts = descResult.score * 10.0;

  const totalPts = namePts + catPts + locPts + colorPts + datePts + descPts;
  const matchPercentage = Math.min(100, Math.max(0, Math.round(totalPts)));

  const reasons = [];
  if (nameResult.brandMatch) {
    reasons.push(`Brand match: ${nameResult.brandMatch}`);
  } else if (nameResult.score >= 0.8) {
    reasons.push(`Exact item title match`);
  } else if (nameResult.sharedTokens.length > 0) {
    reasons.push(`Name keyword match: "${nameResult.sharedTokens.slice(0, 2).join(', ')}"`);
  }

  if (catScore === 1.0) {
    reasons.push(`Same category (${candidateItem.category})`);
  } else if (catScore > 0.5) {
    reasons.push(`Related category (${candidateItem.category} ↔ ${targetItem.category})`);
  }

  if (locScore === 1.0) {
    reasons.push(`Exact campus zone (${candidateItem.zone})`);
  } else if (locScore >= 0.7) {
    reasons.push(`Adjacent campus zone (${candidateItem.zone})`);
  }

  if (colorScore === 1.0) {
    reasons.push(`Color match (${candidateItem.color})`);
  } else if (colorScore >= 0.7) {
    reasons.push(`Color tone similarity (${candidateItem.color} ~ ${targetItem.color})`);
  }

  if (dateScore === 1.0) {
    reasons.push(`Reported on exact same date`);
  } else if (dateScore >= 0.85) {
    reasons.push(`Reported within 24 hours`);
  } else if (dateScore >= 0.7) {
    reasons.push(`Reported within 3 days`);
  }

  if (descResult.keywords.length > 0) {
    reasons.push(`Matching traits: ${descResult.keywords.slice(0, 3).map(k => `"${k}"`).join(', ')}`);
  }

  const allMatchedTokens = [...new Set([...nameResult.sharedTokens, ...descResult.keywords])];

  return {
    candidate: candidateItem,
    score: matchPercentage,
    totalPts: parseFloat(totalPts.toFixed(1)),
    breakdown: {
      name:        { matchPct: Math.round(nameResult.score * 100), pts: parseFloat(namePts.toFixed(1)), maxPts: 25 },
      category:    { matchPct: Math.round(catScore * 100),         pts: parseFloat(catPts.toFixed(1)),  maxPts: 20 },
      location:    { matchPct: Math.round(locScore * 100),         pts: parseFloat(locPts.toFixed(1)),  maxPts: 20 },
      color:       { matchPct: Math.round(colorScore * 100),        pts: parseFloat(colorPts.toFixed(1)), maxPts: 15 },
      date:        { matchPct: Math.round(dateScore * 100),         pts: parseFloat(datePts.toFixed(1)),  maxPts: 10 },
      description: { matchPct: Math.round(descResult.score * 100), pts: parseFloat(descPts.toFixed(1)),  maxPts: 10 }
    },
    reasons,
    matchedTokens: allMatchedTokens,
    brandMatch: nameResult.brandMatch
  };
}

export function findMatches(targetItem, allReports) {
  if (!targetItem) return [];

  const targetId = String(targetItem.id || targetItem._id || '').trim();
  const oppositeType = (targetItem.type || '').toLowerCase() === "lost" ? "found" : "lost";

  const candidates = (allReports || []).filter(r => {
    if (!r) return false;
    const rStatus = (r.status || '').toLowerCase();
    if (rStatus === 'returned' || rStatus === 'closed') return false;
    const rType = (r.type || '').toLowerCase();
    const rId = String(r.id || r._id || '').trim();
    const isOpposite = rType === oppositeType;
    const isNotSelf = targetId ? (rId !== targetId) : (r !== targetItem);
    return isOpposite && isNotSelf;
  });

  const results = candidates.map(c => calculateMatchScore(targetItem, c));
  results.sort((a, b) => b.score - a.score);
  return results;
}

