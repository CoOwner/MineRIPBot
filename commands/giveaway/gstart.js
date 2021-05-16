

module.exports.help = {
    name: "gstart",
    description: "Start a giveaway",
    aliases: ["start"],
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
