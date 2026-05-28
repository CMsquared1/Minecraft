// Game constants
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const VIEW_WIDTH = 50; // blocks visible horizontally
const VIEW_HEIGHT = 37.5; // blocks visible vertically
const WORLD_WIDTH = 500;
const WORLD_HEIGHT = 200;
const DAY_LENGTH = 600; // frames per day (10 seconds at 60fps)
const DAY_PHASE = DAY_LENGTH * 0.5; // when it becomes night

// Game state
const game = {
    world: [],
    player: {
        x: 50,
        y: 50,
        width: 0.8,
        height: 1.6,
        velocityY: 0,
        velocityX: 0,
        health: 10,
        maxHealth: 10,
        hunger: 10,
        maxHunger: 10,
        selectedItem: 0,
        inventory: [
            { itemType: ItemType.WOOD, count: 5 },
            { itemType: ItemType.DIRT, count: 20 },
            { itemType: ItemType.STONE, count: 0 },
            { itemType: ItemType.WOOD_PLANKS, count: 0 },
            { itemType: ItemType.CRAFTING_TABLE, count: 0 }
        ]
    },
    entities: [],
    time: 0,
    isDay: true,
    gameTime: 0,
    repairMode: false,
    miningProgress: {},
    selectedBlock: null
};

// Entity types
const EntityType = {
    ZOMBIE: 1,
    ITEM_DROP: 2
};

// Zombie class
class Zombie {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 0.7;
        this.height = 1.8;
        this.health = 5;
        this.maxHealth = 5;
        this.speed = 1.5;
        this.targetX = game.player.x;
        this.targetY = game.player.y;
        this.attackCooldown = 0;
        this.attackRange = 1.5;
        this.damage = 1;
        this.velocityY = 0;
        this.type = EntityType.ZOMBIE;
    }

    update() {
        // Chase player
        const dx = game.player.x - this.x;
        const dy = game.player.y - this.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > 0.1) {
            this.x += (dx / distance) * this.speed * 0.016;
            this.y += (dy / distance) * this.speed * 0.016;
        }

        // Gravity
        this.velocityY += 0.1;
        this.y += this.velocityY * 0.016;

        // Collision with ground
        const blockBelow = getBlock(Math.floor(this.x), Math.floor(this.y + this.height));
        if (blockBelow && BlockData[blockBelow].solid) {
            this.y = Math.floor(this.y + this.height) - this.height;
            this.velocityY = 0;
        }

        // Attack player
        this.attackCooldown--;
        if (distance < this.attackRange && this.attackCooldown <= 0) {
            game.player.health -= this.damage;
            this.attackCooldown = 60;
        }
    }

    draw(ctx, offsetX, offsetY) {
        // Draw zombie
        const screenX = (this.x - offsetX) * BLOCK_SIZE;
        const screenY = (this.y - offsetY) * BLOCK_SIZE;

        // Body
        ctx.fillStyle = '#4CAF50';
        ctx.fillRect(screenX, screenY, this.width * BLOCK_SIZE, this.height * BLOCK_SIZE);

        // Eyes
        ctx.fillStyle = '#000';
        ctx.fillRect(screenX + 4, screenY + 6, 2, 2);
        ctx.fillRect(screenX + 10, screenY + 6, 2, 2);

        // Health bar
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(screenX, screenY - 3, this.width * BLOCK_SIZE * (this.health / this.maxHealth), 2);
    }
}

// Item drop class
class ItemDrop {
    constructor(x, y, itemType, count = 1) {
        this.x = x;
        this.y = y;
        this.itemType = itemType;
        this.count = count;
        this.velocityY = 0;
        this.type = EntityType.ITEM_DROP;
        this.lifetime = 300; // 5 seconds
    }

    update() {
        this.velocityY += 0.05;
        this.y += this.velocityY * 0.016;
        this.lifetime--;

        const blockBelow = getBlock(Math.floor(this.x), Math.floor(this.y + 0.5));
        if (blockBelow && BlockData[blockBelow].solid) {
            this.y = Math.floor(this.y + 0.5) - 0.5;
            this.velocityY = 0;
        }

        // Pickup if player collides
        const dx = game.player.x - this.x;
        const dy = game.player.y - this.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < 1.5) {
            addItemToInventory(this.itemType, this.count);
            return false; // Remove item
        }

        return true;
    }

    draw(ctx, offsetX, offsetY) {
        const screenX = (this.x - offsetX) * BLOCK_SIZE;
        const screenY = (this.y - offsetY) * BLOCK_SIZE;
        ctx.fillStyle = '#FFD700';
        ctx.fillRect(screenX + 4, screenY + 4, 8, 8);
        ctx.strokeStyle = '#FFA500';
        ctx.strokeRect(screenX + 4, screenY + 4, 8, 8);
    }
}

// Initialize world with procedural generation
function initializeWorld() {
    for (let y = 0; y < WORLD_HEIGHT; y++) {
        game.world[y] = [];
        for (let x = 0; x < WORLD_WIDTH; x++) {
            // Simple terrain generation
            if (y < 50) {
                if (y < 40) {
                    game.world[y][x] = BlockType.AIR;
                } else if (y < 45) {
                    game.world[y][x] = BlockType.GRASS;
                } else {
                    game.world[y][x] = Math.random() > 0.7 ? BlockType.STONE : BlockType.DIRT;
                }
            } else if (y < 60) {
                game.world[y][x] = BlockType.DIRT;
            } else {
                game.world[y][x] = Math.random() > 0.3 ? BlockType.STONE : BlockType.DIRT;
            }
        }
    }

    // Add some trees
    for (let i = 0; i < 15; i++) {
        const treeX = Math.random() * WORLD_WIDTH | 0;
        const treeY = 35;
        // Trunk
        for (let j = 0; j < 5; j++) {
            setBlock(treeX, treeY + j, BlockType.WOOD);
        }
        // Leaves
        for (let dx = -2; dx <= 2; dx++) {
            for (let dy = 0; dy <= 4; dy++) {
                if (Math.random() > 0.3) {
                    setBlock(treeX + dx, treeY - 2 + dy, BlockType.LEAVES);
                }
            }
        }
    }
}

function getBlock(x, y) {
    if (x < 0 || x >= WORLD_WIDTH || y < 0 || y >= WORLD_HEIGHT) return BlockType.AIR;
    return game.world[y][x] || BlockType.AIR;
}

function setBlock(x, y, blockType) {
    if (x < 0 || x >= WORLD_WIDTH || y < 0 || y >= WORLD_HEIGHT) return;
    game.world[y][x] = blockType;
}

// Update game logic
function update() {
    game.gameTime++;

    // Day/night cycle
    const timeInCycle = game.gameTime % DAY_LENGTH;
    game.isDay = timeInCycle < DAY_PHASE;

    // Spawn zombies at night
    if (!game.isDay && Math.random() > 0.99 && game.entities.filter(e => e.type === EntityType.ZOMBIE).length < 8) {
        const spawnX = game.player.x + (Math.random() > 0.5 ? 15 : -15);
        const spawnY = 35;
        game.entities.push(new Zombie(spawnX, spawnY));
    }

    // Despawn zombies at day
    if (game.isDay) {
        game.entities = game.entities.filter(e => e.type !== EntityType.ZOMBIE);
    }

    // Player physics
    const keys = getKeyState();
    let moveX = 0;
    if (keys['w'] || keys['W']) moveX -= 2;
    if (keys['s'] || keys['S']) moveX += 2;
    if (keys['a'] || keys['A']) moveX -= 2;
    if (keys['d'] || keys['D']) moveX += 2;

    game.player.x += moveX * 0.016;

    // Gravity
    game.player.velocityY += 0.15;
    game.player.y += game.player.velocityY * 0.016;

    // Collision with ground
    for (let dy = 0; dy < game.player.height; dy += 0.1) {
        const block = getBlock(Math.floor(game.player.x), Math.floor(game.player.y + dy));
        if (block && BlockData[block].solid) {
            game.player.y = Math.floor(game.player.y + dy) - dy;
            game.player.velocityY = 0;
            if (keys[' ']) {
                game.player.velocityY = -5;
            }
            break;
        }
    }

    // Clamp player position
    game.player.x = Math.max(0.5, Math.min(WORLD_WIDTH - 0.5, game.player.x));

    // Update entities
    game.entities = game.entities.filter(e => {
        e.update();
        return e.lifetime === undefined || e.lifetime > 0;
    });

    // Update UI
    updateUI();
}

// Handle mouse clicks for mining/placing
document.addEventListener('click', (e) => {
    const canvas = document.getElementById('gameCanvas');
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const offsetX = game.player.x - VIEW_WIDTH / 2;
    const offsetY = game.player.y - VIEW_HEIGHT / 2;

    const worldX = (mouseX / BLOCK_SIZE) + offsetX;
    const worldY = (mouseY / BLOCK_SIZE) + offsetY;

    const blockX = Math.floor(worldX);
    const blockY = Math.floor(worldY);

    const selectedInventoryItem = game.player.inventory[game.player.selectedItem];
    if (!selectedInventoryItem || selectedInventoryItem.count === 0) return;

    if (game.repairMode) {
        // Repair or craft
        handleCrafting();
    } else {
        // Check distance to block
        const dx = game.player.x + 0.5 - (blockX + 0.5);
        const dy = game.player.y + 0.8 - (blockY + 0.5);
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < 5) {
            // Either mine or place
            const block = getBlock(blockX, blockY);
            if (block !== BlockType.AIR) {
                // Mine
                mineBlock(blockX, blockY);
            } else {
                // Place
                const itemData = ItemData[selectedInventoryItem.itemType];
                if (itemData && itemData.blockType) {
                    setBlock(blockX, blockY, itemData.blockType);
                    selectedInventoryItem.count--;
                }
            }
        }
    }
});

function mineBlock(x, y) {
    const block = getBlock(x, y);
    if (block === BlockType.AIR) return;

    const blockData = BlockData[block];
    setBlock(x, y, BlockType.AIR);

    // Drop items
    blockData.drops.forEach(drop => {
        const count = Math.random() < drop.count ? 1 : 0;
        if (count > 0) {
            game.entities.push(new ItemDrop(x + 0.5, y + 0.5, drop.type, count));
        }
    });
}

function addItemToInventory(itemType, count) {
    for (let i = 0; i < game.player.inventory.length; i++) {
        const slot = game.player.inventory[i];
        if (slot.itemType === itemType && slot.count < 64) {
            slot.count += count;
            return;
        }
    }
    // Add to empty slot
    for (let i = 0; i < game.player.inventory.length; i++) {
        const slot = game.player.inventory[i];
        if (slot.count === 0) {
            slot.itemType = itemType;
            slot.count = count;
            return;
        }
    }
}

function handleCrafting() {
    const selectedItem = game.player.inventory[game.player.selectedItem];
    if (!selectedItem || selectedItem.count === 0) return;

    // Simple crafting: 4 planks from 1 wood
    if (selectedItem.itemType === ItemType.WOOD && selectedItem.count > 0) {
        selectedItem.count--;
        addItemToInventory(ItemType.WOOD_PLANKS, 4);
    }
    // Wooden pickaxe from 3 planks
    else if (selectedItem.itemType === ItemType.WOOD_PLANKS && selectedItem.count >= 3) {
        selectedItem.count -= 3;
        addItemToInventory(ItemType.WOODEN_PICKAXE, 1);
    }
    // Stone pickaxe from 3 stone
    else if (selectedItem.itemType === ItemType.STONE && selectedItem.count >= 3) {
        selectedItem.count -= 3;
        addItemToInventory(ItemType.STONE_PICKAXE, 1);
    }
}

// Render game
function render() {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    // Calculate camera offset
    const offsetX = game.player.x - VIEW_WIDTH / 2;
    const offsetY = game.player.y - VIEW_HEIGHT / 2;

    // Draw background
    ctx.fillStyle = game.isDay ? '#87CEEB' : '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw world blocks
    const startX = Math.max(0, Math.floor(offsetX));
    const endX = Math.min(WORLD_WIDTH, Math.ceil(offsetX + VIEW_WIDTH));
    const startY = Math.max(0, Math.floor(offsetY));
    const endY = Math.min(WORLD_HEIGHT, Math.ceil(offsetY + VIEW_HEIGHT));

    for (let y = startY; y < endY; y++) {
        for (let x = startX; x < endX; x++) {
            const block = getBlock(x, y);
            if (block !== BlockType.AIR) {
                const screenX = (x - offsetX) * BLOCK_SIZE;
                const screenY = (y - offsetY) * BLOCK_SIZE;
                const texture = getBlockTexture(block);
                ctx.drawImage(texture, screenX, screenY, BLOCK_SIZE, BLOCK_SIZE);
            }
        }
    }

    // Draw entities
    game.entities.forEach(entity => entity.draw(ctx, offsetX, offsetY));

    // Draw player
    const playerScreenX = (game.player.x - offsetX) * BLOCK_SIZE;
    const playerScreenY = (game.player.y - offsetY) * BLOCK_SIZE;
    ctx.fillStyle = '#FF9999';
    ctx.fillRect(playerScreenX, playerScreenY, game.player.width * BLOCK_SIZE, game.player.height * BLOCK_SIZE);
    // Eyes
    ctx.fillStyle = '#000';
    ctx.fillRect(playerScreenX + 4, playerScreenY + 6, 2, 2);
    ctx.fillRect(playerScreenX + 8, playerScreenY + 6, 2, 2);
}

// Update UI
function updateUI() {
    document.getElementById('timeOfDay').textContent = `Time: ${game.isDay ? 'Day' : 'Night 🌙'}`;
    document.getElementById('health').textContent = `❤️ Health: ${game.player.health}/${game.player.maxHealth}`;
    document.getElementById('hunger').textContent = `🍗 Hunger: ${game.player.hunger}/${game.player.maxHunger}`;

    const selectedItem = game.player.inventory[game.player.selectedItem];
    const itemName = selectedItem && selectedItem.count > 0
        ? ItemData[selectedItem.itemType]?.name || 'Unknown'
        : 'Empty';
    document.getElementById('held').textContent = `Holding: ${itemName}`;

    let inventoryHTML = '';
    game.player.inventory.forEach((slot, i) => {
        const selected = i === game.player.selectedItem ? 'active' : '';
        const count = slot.count > 0 ? slot.count : '';
        inventoryHTML += `<div class="inventory-slot ${selected}" title="${slot.count > 0 ? ItemData[slot.itemType]?.name : 'Empty'}">${count}</div>`;
    });
    document.getElementById('inventory').innerHTML = inventoryHTML;
}

// Keyboard state tracking
const keyState = {};
document.addEventListener('keydown', (e) => {
    keyState[e.key] = true;
    if (e.key === '1') game.player.selectedItem = 0;
    if (e.key === '2') game.player.selectedItem = 1;
    if (e.key === '3') game.player.selectedItem = 2;
    if (e.key === '4') game.player.selectedItem = 3;
    if (e.key === '5') game.player.selectedItem = 4;
    if (e.key === 'r' || e.key === 'R') game.repairMode = !game.repairMode;
});
document.addEventListener('keyup', (e) => {
    keyState[e.key] = false;
});

function getKeyState() {
    return keyState;
}

// Game loop
function gameLoop() {
    update();
    render();
    requestAnimationFrame(gameLoop);
}

// Start game
initializeWorld();
gameLoop();
