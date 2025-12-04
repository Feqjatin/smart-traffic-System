import math

def min_rows_needed(road_width, car_width, bike_width,
                    cnt_cars, cnt_buses, cnt_bikes):
    """
    Packs vehicles to minimize rows with this order:
    1) Place buses side-by-side; each bus occupies TWO rows (same horizontal slots in both rows).
       In each such bus-pair of rows, fill remaining width in EACH row with cars first, then bikes.
    2) After buses are done, place remaining cars in new rows; fill each such row's leftover with bikes.
    3) Finally, place any remaining bikes in rows of bikes.

    Returns:
        int: minimum number of rows needed.
    """
    if car_width <= 0 or bike_width <= 0 or road_width <= 0:
        raise ValueError("Widths must be positive.")
    if car_width > road_width:
        raise ValueError("car/bus width cannot exceed road width.")
    if bike_width > road_width:
        
        raise ValueError("bike width cannot exceed road width.")

    rows = 0

    
    buses_per_row = road_width // car_width
    if cnt_buses > 0 and buses_per_row == 0:
        raise ValueError("Bus cannot fit in road width.")

    remaining_buses = cnt_buses
    while remaining_buses > 0:
         
        rows += 2

        
        placed_buses = min(remaining_buses, buses_per_row)
        remaining_buses -= placed_buses

        leftover_width = road_width - placed_buses * car_width

        
        for _ in range(2):
            # Cars first
            cars_fit = min(cnt_cars, leftover_width // car_width)
            cnt_cars -= cars_fit
            after_cars_leftover = leftover_width - cars_fit * car_width

            # Then bikes
            bikes_fit = min(cnt_bikes, after_cars_leftover // bike_width)
            cnt_bikes -= bikes_fit
            

   
    if cnt_cars > 0:
        cars_per_row = road_width // car_width
        if cars_per_row == 0:
            raise ValueError("Car cannot fit in road width.")

        while cnt_cars > 0:
            
            placed_cars = min(cnt_cars, cars_per_row)
            cnt_cars -= placed_cars

            
            leftover = road_width - placed_cars * car_width
            bikes_fit = min(cnt_bikes, leftover // bike_width)
            cnt_bikes -= bikes_fit

            rows += 1

   
    if cnt_bikes > 0:
        bikes_per_row = road_width // bike_width
        if bikes_per_row == 0:
            raise ValueError("Bike cannot fit in road width.")
        rows += math.ceil(cnt_bikes / bikes_per_row)

    return rows
