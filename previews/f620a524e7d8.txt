
# 安装并加载所需包
install.packages(c("sp", "spdep", "sf", "spatialreg", "car"))
library(sp)
library(spdep)
library(sf)
library(spatialreg)
library(car)

# 加载示例数据集：meuse
data(meuse)
coordinates(meuse) <- ~x+y
proj4string(meuse) <- CRS("+init=epsg:28992")
meuse_sf <- st_as_sf(meuse)

# 创建空间权重矩阵
nb <- knn2nb(knearneigh(coordinates(meuse), k=4))
lw <- nb2listw(nb, style="W")

# 简单线性回归：cadmium ~ dist
model_slr <- lm(cadmium ~ dist, data = meuse)
summary(model_slr)

# 多元线性回归：cadmium ~ dist + elev + om
model_mlr <- lm(cadmium ~ dist + elev + om, data = meuse)
summary(model_mlr)

# 空间误差模型（SEM）
model_sem <- errorsarlm(cadmium ~ dist + elev + om, data = meuse, listw = lw)
summary(model_sem)

# 空间滞后模型（SAR / SLR）
model_sar <- lagsarlm(cadmium ~ dist + elev + om, data = meuse, listw = lw)
summary(model_sar)

# 空间杜宾模型（SDM）
model_sdm <- lagsarlm(cadmium ~ dist + elev + om, data = meuse, listw = lw, type = "mixed")
summary(model_sdm)

# 效果可视化（残差或预测图可自定义）
par(mfrow = c(2, 2))
plot(model_mlr)

# 查看 VIF（多重共线性检测）
vif(model_mlr)

