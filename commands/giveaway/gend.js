

module.exports.help = {
    name: "gend",
    description: "Ends a giveaway",
    aliases: ["end"],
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
