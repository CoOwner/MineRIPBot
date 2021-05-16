
module.exports.help = {
    name: "suggest",
    description: "Make a suggestion",
    aliases: ["suggestion"],
    category: "general"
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
