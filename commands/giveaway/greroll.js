

module.exports.help = {
    name: "greroll",
    description: "Rerolls a giveaway",
    aliases: ["reroll"],
    category: "giveaway"
}

module.exports.requirements = {
    userPerms: [],
    clientPerms: [],
    ownerOnly: false
}

module.exports.limits = {
    rateLimit: 5,
    cooldown: 1e4
}
