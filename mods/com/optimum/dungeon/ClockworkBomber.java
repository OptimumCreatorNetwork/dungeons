/*
 * Optimum Dungeon: a city monster that blows up when it is beaten.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.Assets;
import com.watabou.pixeldungeon.Dungeon;
import com.watabou.pixeldungeon.ResultDescriptions;
import com.watabou.pixeldungeon.actors.Actor;
import com.watabou.pixeldungeon.actors.Char;
import com.watabou.pixeldungeon.actors.mobs.Mob;
import com.watabou.noosa.audio.Sample;
import com.watabou.utils.Random;
import com.watabou.pixeldungeon.effects.CellEmitter;
import com.watabou.pixeldungeon.effects.particles.BlastParticle;
import com.watabou.pixeldungeon.effects.particles.SmokeParticle;
import com.watabou.pixeldungeon.items.Bomb;
import com.watabou.pixeldungeon.levels.Level;
import com.watabou.pixeldungeon.utils.GLog;
import com.watabou.pixeldungeon.utils.Utils;

public class ClockworkBomber extends Mob {
	
	{
		name = "clockwork bomber";
		spriteClass = BomberSprite.class;
		
		HP = HT = 55;
		defenseSkill = 16;
		
		EXP = 13;
		maxLvl = 24;
		
		loot = Bomb.class;
		lootChance = 0.4f;
	}
	
	@Override
	public int damageRoll() {
		return Random.NormalIntRange( 10, 18 );
	}
	
	@Override
	public int attackSkill( Char target ) {
		return 26;
	}
	
	@Override
	public int dr() {
		return 8;
	}
	
	@Override
	public void die( Object cause ) {
		
		super.die( cause );
		
		Sample.INSTANCE.play( Assets.SND_BLAST, 2 );
		if (Dungeon.visible[pos]) {
			CellEmitter.center( pos ).burst( BlastParticle.FACTORY, 24 );
		}
		
		for (int n : Level.NEIGHBOURS8) {
			int cell = pos + n;
			if (cell < 0 || cell >= Level.LENGTH) {
				continue;
			}
			if (Dungeon.visible[cell]) {
				CellEmitter.get( cell ).burst( SmokeParticle.FACTORY, 3 );
			}
			Char ch = Actor.findChar( cell );
			if (ch != null && ch.isAlive()) {
				int dmg = Random.IntRange( 8, 20 ) - Random.Int( ch.dr() + 1 );
				if (dmg > 0) {
					ch.damage( dmg, this );
					if (ch == Dungeon.hero && !ch.isAlive()) {
						Dungeon.fail( Utils.format( ResultDescriptions.MOB, Utils.indefinite( name ), Dungeon.depth ) );
						GLog.n( "The clockwork bomber's explosion killed you..." );
					}
				}
			}
		}
	}
	
	@Override
	public String description() {
		return
			"Dwarven engineers built these to clear blocked tunnels. The fuse on its head is already lit: when it falls it goes off, so do not be standing next to it.";
	}
}
