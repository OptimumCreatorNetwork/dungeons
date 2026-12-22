/*
 * Optimum Dungeon: the monsters drawn for Optimum Dungeon (16x16, eleven frames: two idle, two attack, four run, three fall).
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.noosa.TextureFilm;
import com.watabou.pixeldungeon.sprites.MobSprite;

public class OdSprite extends MobSprite {
	
	private int blood = 0xFFBB0000;
	
	protected void setup( String picture, int blood, int runSpeed ) {
		
		this.blood = blood;
		texture( picture );
		
		TextureFilm frames = new TextureFilm( texture, 16, 16 );
		
		idle = new Animation( 2, true );
		idle.frames( frames, 0, 0, 0, 1, 0, 1 );
		
		run = new Animation( runSpeed, true );
		run.frames( frames, 4, 5, 6, 7 );
		
		attack = new Animation( 12, false );
		attack.frames( frames, 2, 3, 0 );
		
		zap = attack.clone();
		
		die = new Animation( 10, false );
		die.frames( frames, 8, 9, 10 );
		
		play( idle );
	}
	
	@Override
	public int blood() {
		return blood;
	}
}
